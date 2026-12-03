<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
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
