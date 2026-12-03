<?php

namespace Tests\Feature;

use App\Models\MarketingPlan;
use App\Models\Rep;
use App\Models\SalesGoal;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WebAuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    public function test_forecast_routes_require_authentication(): void
    {
        $this->get('/forecast')->assertRedirect('/login');
    }

    public function test_forecast_detail_requires_authentication(): void
    {
        $rep = Rep::create(['name' => 'Nimal']);
        $goal = SalesGoal::create([
            'rep_id' => $rep->id,
            'title' => '2027 Goal',
            'year' => 2027,
            'baseline_amount' => 0,
            'target_amount' => 120000,
        ]);

        $this->get("/forecast/{$goal->id}")->assertRedirect('/login');
    }

    public function test_an_authenticated_user_can_open_the_forecast_list(): void
    {
        $company = User::factory()->create(['role' => 'company']);

        $this->actingAs($company)->get('/forecast')->assertOk();
    }

    public function test_web_registration_cannot_self_assign_the_officer_role(): void
    {
        $this->post('/register', [
            'name' => 'Sneaky Officer',
            'email' => 'sneaky@example.lk',
            'organization_name' => 'Nope',
            'role' => 'officer',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertRedirect(route('home'));

        $this->assertDatabaseHas('users', [
            'email' => 'sneaky@example.lk',
            'role' => 'company',
        ]);
    }

    public function test_marketing_plan_routes_require_authentication(): void
    {
        $plan = MarketingPlan::create(['business_name' => 'Private Co']);

        $this->get('/marketing-plan')->assertRedirect('/login');
        $this->get("/marketing-plan/{$plan->id}")->assertRedirect('/login');
    }

    public function test_an_authenticated_user_can_view_plans(): void
    {
        $officer = User::factory()->create(['role' => 'officer']);
        $plan = MarketingPlan::create(['business_name' => 'Private Co']);

        $this->actingAs($officer)->get('/marketing-plan')->assertOk();
        $this->actingAs($officer)->get("/marketing-plan/{$plan->id}")->assertOk();
    }
}
