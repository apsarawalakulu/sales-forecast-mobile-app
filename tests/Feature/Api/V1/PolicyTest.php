<?php

namespace Tests\Feature\Api\V1;

use App\Models\MarketingPlan;
use App\Models\SalesGoal;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class PolicyTest extends TestCase
{
    use RefreshDatabase;

    public function test_officer_and_company_permissions_are_separated(): void
    {
        $officer = User::factory()->create(['role' => 'officer']);
        $company = User::factory()->create(['role' => 'company']);
        $rep = User::factory()->create(['role' => 'rep']);

        $this->assertTrue($officer->can('create', MarketingPlan::class));
        $this->assertFalse($company->can('create', MarketingPlan::class));
        $this->assertFalse($rep->can('create', MarketingPlan::class));

        $this->assertTrue($company->can('create', SalesGoal::class));
        $this->assertFalse($officer->can('create', SalesGoal::class));

        $this->assertTrue($rep->can('viewAny', SalesGoal::class));
        $this->assertTrue($rep->can('viewAny', MarketingPlan::class));
    }

    public function test_a_forbidden_action_returns_a_403_json_envelope(): void
    {
        Route::middleware('auth:sanctum')->get('/api/v1/_test/forbidden', function () {
            throw new \Illuminate\Auth\Access\AuthorizationException('You may not do that.');
        });

        $user = User::factory()->create(['role' => 'company']);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/v1/_test/forbidden')
            ->assertStatus(403)
            ->assertJsonPath('message', 'You may not do that.');
    }

    public function test_api_404s_are_json(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->deleteJson('/api/v1/devices/999999')
            ->assertStatus(404)
            ->assertHeader('content-type', 'application/json');
    }
}
