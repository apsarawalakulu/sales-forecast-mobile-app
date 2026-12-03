<?php

namespace Tests\Feature\Api\V1;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_returns_a_token_and_the_user(): void
    {
        $user = User::factory()->create([
            'role' => 'officer',
            'password' => 'secret123',
        ]);

        $response = $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'secret123',
            'device_name' => 'Pixel 8',
        ]);

        $response->assertOk()
            ->assertJsonStructure([
                'token',
                'token_type',
                'expires_in',
                'user' => ['id', 'name', 'email', 'role', 'role_label', 'is_officer', 'is_company', 'is_rep'],
            ])
            ->assertJsonPath('token_type', 'Bearer')
            ->assertJsonPath('user.role', 'officer')
            ->assertJsonPath('user.is_officer', true);

        $this->assertDatabaseCount('personal_access_tokens', 1);
    }

    public function test_login_with_a_wrong_password_returns_401_with_an_error_envelope(): void
    {
        $user = User::factory()->create(['password' => 'secret123']);

        $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
            'device_name' => 'Pixel 8',
        ])
            ->assertStatus(401)
            ->assertJsonPath('message', 'The provided credentials do not match our records.')
            ->assertJsonStructure(['message', 'errors' => ['email']]);

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_login_validation_errors_use_the_422_envelope(): void
    {
        $this->postJson('/api/v1/auth/login', [])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['email', 'password', 'device_name']]);
    }

    public function test_me_requires_a_token(): void
    {
        $this->getJson('/api/v1/auth/me')
            ->assertStatus(401)
            ->assertJsonPath('message', 'Unauthenticated.');
    }

    public function test_me_returns_the_authenticated_user(): void
    {
        $user = User::factory()->create(['role' => 'company']);

        $token = $user->createToken('iPhone')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('data.role', 'company');
    }

    public function test_logout_revokes_only_the_current_token(): void
    {
        $user = User::factory()->create();
        $phone = $user->createToken('phone');
        $tablet = $user->createToken('tablet');

        $this->withHeader('Authorization', 'Bearer '.$phone->plainTextToken)
            ->postJson('/api/v1/auth/logout')
            ->assertNoContent();

        $this->assertDatabaseCount('personal_access_tokens', 1);
        $this->assertDatabaseHas('personal_access_tokens', ['name' => 'tablet']);

        // Drop the cached guard so the revoked token is re-checked from scratch.
        $this->app['auth']->forgetGuards();

        $this->withHeader('Authorization', 'Bearer '.$phone->plainTextToken)
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401);
    }

    public function test_devices_can_be_listed_and_revoked(): void
    {
        $user = User::factory()->create();
        $current = $user->createToken('phone');
        $other = $user->createToken('old-laptop');

        $this->withHeader('Authorization', 'Bearer '.$current->plainTextToken)
            ->getJson('/api/v1/devices')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonFragment(['name' => 'phone', 'is_current' => true])
            ->assertJsonFragment(['name' => 'old-laptop', 'is_current' => false]);

        $this->withHeader('Authorization', 'Bearer '.$current->plainTextToken)
            ->deleteJson('/api/v1/devices/'.$other->accessToken->id)
            ->assertNoContent();

        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $other->accessToken->id]);
    }

    public function test_a_user_cannot_revoke_another_users_device(): void
    {
        $owner = User::factory()->create();
        $attacker = User::factory()->create();
        $victimToken = $owner->createToken('owner-phone');

        $this->actingAs($attacker, 'sanctum')
            ->deleteJson('/api/v1/devices/'.$victimToken->accessToken->id)
            ->assertStatus(404);

        $this->assertDatabaseHas('personal_access_tokens', ['id' => $victimToken->accessToken->id]);
    }

    public function test_register_always_creates_a_company_account_even_if_role_is_sent(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'New Manager',
            'email' => 'manager@example.lk',
            'organization_name' => 'Example Foods',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'device_name' => 'Pixel 8',
            'role' => 'officer',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('user.role', 'company')
            ->assertJsonPath('user.is_officer', false);

        $this->assertDatabaseHas('users', [
            'email' => 'manager@example.lk',
            'role' => 'company',
        ]);
    }

    public function test_register_validation_errors_use_the_422_envelope(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'email' => 'not-an-email',
            'password' => 'short',
        ])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['name', 'email', 'password', 'device_name']]);
    }

    public function test_login_is_rate_limited_after_five_attempts(): void
    {
        $user = User::factory()->create(['password' => 'secret123']);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => $user->email,
                'password' => 'wrong-password',
                'device_name' => 'Pixel 8',
            ])->assertStatus(401);
        }

        $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
            'device_name' => 'Pixel 8',
        ])->assertStatus(429);
    }
}
