<?php

namespace Tests\Feature\Api\V1;

use App\Models\Rep;
use App\Models\User;
use App\Notifications\PasswordResetCode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class AccountLifecycleTest extends TestCase
{
    use RefreshDatabase;

    public function test_forgot_password_emails_a_reset_code_to_an_existing_user(): void
    {
        Notification::fake();

        $user = User::factory()->create();

        $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])
            ->assertOk()
            ->assertJsonPath('message', 'If that email address is registered, a reset code has been sent.');

        Notification::assertSentTo($user, PasswordResetCode::class);

        $this->assertDatabaseHas('password_reset_tokens', ['email' => $user->email]);
    }

    public function test_forgot_password_does_not_reveal_whether_an_account_exists(): void
    {
        Notification::fake();

        $response = $this->postJson('/api/v1/auth/forgot-password', [
            'email' => 'nobody@example.lk',
        ]);

        $response->assertOk()
            ->assertJsonPath('message', 'If that email address is registered, a reset code has been sent.');

        Notification::assertNothingSent();
        $this->assertDatabaseCount('password_reset_tokens', 0);
    }

    public function test_forgot_password_validation_errors_use_the_422_envelope(): void
    {
        $this->postJson('/api/v1/auth/forgot-password', ['email' => 'not-an-email'])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['email']]);
    }

    public function test_a_valid_code_resets_the_password_and_revokes_every_token(): void
    {
        Notification::fake();

        $user = User::factory()->create([
            'email' => 'reset@example.lk',
            'password' => 'old-password',
        ]);
        $user->createToken('phone');
        $user->createToken('tablet');

        $code = $this->requestCode($user);

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => $user->email,
            'code' => $code,
            'password' => 'new-password-123',
            'password_confirmation' => 'new-password-123',
        ])
            ->assertOk()
            ->assertJsonPath('message', 'Your password has been reset. Sign in with your new password.');

        $this->assertDatabaseCount('password_reset_tokens', 0);
        $this->assertDatabaseCount('personal_access_tokens', 0);

        $this->assertFalse(Hash::check('old-password', $user->fresh()->password));
        $this->assertTrue(Hash::check('new-password-123', $user->fresh()->password));

        $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'new-password-123',
            'device_name' => 'Pixel 8',
        ])->assertOk();
    }

    public function test_a_wrong_code_is_rejected(): void
    {
        Notification::fake();

        $user = User::factory()->create(['email' => 'reset@example.lk']);

        $code = $this->requestCode($user);
        $wrong = $code === '123456' ? '654321' : '123456';

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => $user->email,
            'code' => $wrong,
            'password' => 'new-password-123',
            'password_confirmation' => 'new-password-123',
        ])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['code']]);

        $this->assertDatabaseHas('password_reset_tokens', ['email' => $user->email]);
    }

    public function test_an_expired_code_is_rejected(): void
    {
        $user = User::factory()->create(['email' => 'reset@example.lk']);

        DB::table('password_reset_tokens')->insert([
            'email' => $user->email,
            'token' => Hash::make('123456'),
            'created_at' => now()->subMinutes(61),
        ]);

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => $user->email,
            'code' => '123456',
            'password' => 'new-password-123',
            'password_confirmation' => 'new-password-123',
        ])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['code']]);
    }

    public function test_reset_password_validation_errors_use_the_422_envelope(): void
    {
        $this->postJson('/api/v1/auth/reset-password', [
            'email' => 'not-an-email',
            'code' => 'abc',
            'password' => 'short',
        ])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['email', 'code', 'password']]);
    }

    public function test_account_deletion_requires_authentication(): void
    {
        $this->deleteJson('/api/v1/auth/account', ['password' => 'password'])
            ->assertStatus(401);
    }

    public function test_an_account_can_be_deleted_with_the_correct_password(): void
    {
        $user = User::factory()->create(['password' => 'secret123']);
        $rep = Rep::create(['name' => 'Deletable Rep', 'user_id' => $user->id]);
        $token = $user->createToken('phone')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->deleteJson('/api/v1/auth/account', ['password' => 'secret123'])
            ->assertNoContent();

        $this->assertDatabaseMissing('users', ['id' => $user->id]);
        $this->assertDatabaseCount('personal_access_tokens', 0);

        // Historical data survives; the rep profile is simply unlinked.
        $this->assertDatabaseHas('reps', ['id' => $rep->id, 'user_id' => null]);

        // Drop the cached guard so the deleted token is re-checked from scratch.
        $this->app['auth']->forgetGuards();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401);
    }

    public function test_account_deletion_is_rejected_with_a_wrong_password(): void
    {
        $user = User::factory()->create(['password' => 'secret123']);
        $token = $user->createToken('phone')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->deleteJson('/api/v1/auth/account', ['password' => 'wrong-password'])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['password']]);

        $this->assertDatabaseHas('users', ['id' => $user->id]);
    }

    private function requestCode(User $user): string
    {
        $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])
            ->assertOk();

        $code = null;

        Notification::assertSentTo(
            $user,
            PasswordResetCode::class,
            function (PasswordResetCode $notification) use (&$code) {
                $code = $notification->code;

                return true;
            },
        );

        $this->assertNotNull($code, 'No reset code was sent.');

        return $code;
    }
}
