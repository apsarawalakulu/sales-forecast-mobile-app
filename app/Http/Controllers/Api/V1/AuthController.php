<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\Rep;
use App\Models\User;
use App\Notifications\PasswordResetCode;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    /**
     * Exchange email + password for a personal access token.
     * Route middleware: throttle:api, throttle:login.
     */
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'device_name' => ['required', 'string', 'max:80'],
        ]);

        $user = User::where('email', $data['email'])->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials do not match our records.'],
            ])->status(401);
        }

        return $this->tokenResponse($user, $data['device_name']);
    }

    /**
     * Public sign-up. Always creates a `company` account: officer and rep
     * accounts are provisioned by SEDD and can never be self-assigned.
     */
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users'],
            'organization_name' => ['nullable', 'string', 'max:255'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'device_name' => ['required', 'string', 'max:80'],
        ]);

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'role' => 'company',
            'organization_name' => $data['organization_name'] ?? null,
            'password' => Hash::make($data['password']),
        ]);

        return $this->tokenResponse($user, $data['device_name'], 201);
    }

    /**
     * Start a mobile password reset by emailing a 6-digit code.
     *
     * The response is deliberately identical whether or not the account
     * exists, so this endpoint cannot be used to enumerate users.
     */
    public function forgotPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'email'],
        ]);

        $user = User::where('email', $data['email'])->first();

        if ($user) {
            $code = (string) random_int(100000, 999999);

            DB::table('password_reset_tokens')->updateOrInsert(
                ['email' => $user->email],
                ['token' => Hash::make($code), 'created_at' => now()],
            );

            try {
                $user->notify(new PasswordResetCode($code));
            } catch (\Throwable $exception) {
                // Never break the public flow when mail transport is down.
                report($exception);
            }
        }

        return response()->json([
            'message' => 'If that email address is registered, a reset code has been sent.',
        ]);
    }

    /**
     * Complete a password reset with the emailed code.
     *
     * On success every existing token is revoked, so a stolen session cannot
     * survive a password reset.
     */
    public function resetPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'email'],
            'code' => ['required', 'string', 'digits:6'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $record = DB::table('password_reset_tokens')
            ->where('email', $data['email'])
            ->first();

        $expiresInMinutes = (int) config('auth.passwords.users.expire', 60);

        $valid = $record !== null
            && $record->created_at !== null
            && Carbon::parse($record->created_at)->addMinutes($expiresInMinutes)->isFuture()
            && Hash::check($data['code'], $record->token);

        if (! $valid) {
            throw ValidationException::withMessages([
                'code' => ['This reset code is invalid or has expired. Request a new one.'],
            ])->status(422);
        }

        $user = User::where('email', $data['email'])->firstOrFail();

        $user->forceFill([
            'password' => Hash::make($data['password']),
        ])->save();

        DB::table('password_reset_tokens')->where('email', $user->email)->delete();
        $user->tokens()->delete();

        return response()->json([
            'message' => 'Your password has been reset. Sign in with your new password.',
        ]);
    }

    /**
     * Permanently delete the signed-in account.
     *
     * Historical business data is retained: the rep profile is unlinked
     * (user_id = null) so its goals and sales stay intact, while the login,
     * tokens, sessions and reset codes are removed.
     */
    public function destroyAccount(Request $request): Response
    {
        $data = $request->validate([
            'password' => ['required', 'string'],
        ]);

        $user = $request->user();

        if (! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages([
                'password' => ['The password is incorrect.'],
            ])->status(422);
        }

        DB::transaction(function () use ($user) {
            Rep::where('user_id', $user->id)->update(['user_id' => null]);

            DB::table('password_reset_tokens')->where('email', $user->email)->delete();
            DB::table('sessions')->where('user_id', $user->id)->delete();

            $user->tokens()->delete();
            $user->delete();
        });

        return response()->noContent();
    }

    public function me(Request $request): UserResource
    {
        return new UserResource($request->user()->loadMissing('rep'));
    }

    public function logout(Request $request): Response
    {
        $token = $request->user()->currentAccessToken();

        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }

        return response()->noContent();
    }

    /** Devices/sessions this account is signed in on. */
    public function devices(Request $request): JsonResponse
    {
        $currentId = $request->user()->currentAccessToken()?->id;

        $devices = $request->user()->tokens()->orderByDesc('last_used_at')->get()
            ->map(fn (PersonalAccessToken $token) => [
                'id' => $token->id,
                'name' => $token->name,
                'abilities' => $token->abilities,
                'last_used_at' => $token->last_used_at?->toIso8601String(),
                'created_at' => $token->created_at?->toIso8601String(),
                'is_current' => $token->id === $currentId,
            ]);

        return response()->json(['data' => $devices]);
    }

    /** Revoke one of this account's tokens (lost/stolen device). */
    public function destroyDevice(Request $request, int $tokenId): Response
    {
        $token = $request->user()->tokens()->whereKey($tokenId)->firstOrFail();

        $token->delete();

        return response()->noContent();
    }

    private function tokenResponse(User $user, string $deviceName, int $status = 200): JsonResponse
    {
        $expiresInMinutes = config('sanctum.expiration');

        $token = $user->createToken($deviceName, ['role:'.$user->role])->plainTextToken;

        return response()->json([
            'token' => $token,
            'token_type' => 'Bearer',
            'expires_in' => $expiresInMinutes ? $expiresInMinutes * 60 : null,
            'user' => new UserResource($user->loadMissing('rep')),
        ], $status);
    }
}
