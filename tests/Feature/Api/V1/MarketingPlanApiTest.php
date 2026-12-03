<?php

namespace Tests\Feature\Api\V1;

use App\Models\MarketingPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MarketingPlanApiTest extends TestCase
{
    use RefreshDatabase;

    private User $officer;

    private User $company;

    protected function setUp(): void
    {
        parent::setUp();

        $this->officer = User::factory()->create([
            'name' => 'K. Wickramasinghe',
            'role' => 'officer',
        ]);

        $this->company = User::factory()->create(['role' => 'company']);
    }

    private function makePlan(array $overrides = []): MarketingPlan
    {
        return MarketingPlan::create(array_merge([
            'business_name' => 'Ceylon Pure Agro Foods',
            'entrepreneur_name' => 'K.A. Sunimal Perera',
            'address_division' => 'Gampaha DS Division',
            'main_product_service_summary' => 'Dehydrated fruit packs',
            'plan_period_from' => '2026-01-01',
            'plan_period_to' => '2026-12-31',
            'approval_status' => 'draft',
        ], $overrides));
    }

    public function test_guests_cannot_access_the_plans_api(): void
    {
        $this->getJson('/api/v1/marketing-plans')
            ->assertStatus(401)
            ->assertJsonPath('message', 'Unauthenticated.');

        $this->getJson('/api/v1/marketing-plans/template')->assertStatus(401);
    }

    public function test_index_is_paginated_and_returns_summary_aliases(): void
    {
        for ($i = 0; $i < 25; $i++) {
            $this->makePlan(['business_name' => "Plan {$i}"]);
        }

        $this->actingAs($this->company, 'sanctum')
            ->getJson('/api/v1/marketing-plans?per_page=10')
            ->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('meta.total', 25)
            ->assertJsonPath('meta.per_page', 10)
            ->assertJsonPath('meta.last_page', 3)
            ->assertJsonStructure([
                'data' => [[
                    'id',
                    'business_name',
                    'entrepreneur_name',
                    'divisional_secretariat',
                    'main_product',
                    'plan_period_start',
                    'plan_period_end',
                    'approval_status',
                    'updated_at',
                ]],
                'links' => ['first', 'last', 'prev', 'next'],
                'meta' => ['current_page', 'last_page', 'per_page', 'total'],
            ])
            ->assertJsonPath('data.0.divisional_secretariat', 'Gampaha DS Division')
            ->assertJsonPath('data.0.main_product', 'Dehydrated fruit packs')
            ->assertJsonPath('data.0.plan_period_start', '2026-01-01')
            ->assertJsonPath('data.0.plan_period_end', '2026-12-31');
    }

    public function test_index_filters_by_search_and_status(): void
    {
        $this->makePlan(['business_name' => 'Ceylon Pure Agro', 'approval_status' => 'approved']);
        $this->makePlan([
            'business_name' => 'GreenLife Agro',
            'entrepreneur_name' => 'Nimal Silva',
            'approval_status' => 'draft',
        ]);
        $this->makePlan([
            'business_name' => 'Sunimal Organics',
            'entrepreneur_name' => 'K.A. Sunimal Perera',
            'approval_status' => 'draft',
        ]);

        $this->actingAs($this->officer, 'sanctum')
            ->getJson('/api/v1/marketing-plans?search=Ceylon')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.business_name', 'Ceylon Pure Agro');

        $this->actingAs($this->officer, 'sanctum')
            ->getJson('/api/v1/marketing-plans?search=Organics')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.business_name', 'Sunimal Organics');

        $this->actingAs($this->officer, 'sanctum')
            ->getJson('/api/v1/marketing-plans?status=approved')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->actingAs($this->officer, 'sanctum')
            ->getJson('/api/v1/marketing-plans?search=Ceylon&status=draft')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        $this->actingAs($this->officer, 'sanctum')
            ->getJson('/api/v1/marketing-plans?status=not-a-status')
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['status']]);
    }

    public function test_template_returns_the_default_wizard_document(): void
    {
        $this->actingAs($this->officer, 'sanctum')
            ->getJson('/api/v1/marketing-plans/template')
            ->assertOk()
            ->assertJsonPath('data.approval_status', 'draft')
            ->assertJsonCount(7, 'data.competitive_7ps')
            ->assertJsonCount(1, 'data.target_customer_profiles')
            ->assertJsonCount(1, 'data.action_plans')
            ->assertJsonStructure([
                'data' => [
                    'business_name',
                    'divisional_secretariat',
                    'main_product',
                    'plan_period_start',
                    'plan_period_end',
                    'target_customer_profiles',
                    'competitors',
                    'supply_capacities',
                    'competitive_7ps',
                    'swot_strengths_list',
                    'strategies_4ps',
                    'marketing_expense_budget',
                    'sales_forecast_monthly',
                    'sales_forecast_longterm',
                    'action_plans',
                    'approval_status',
                    'recommended_by',
                    'recommendation_notes',
                    'approved_at',
                ],
            ]);

        $this->actingAs($this->company, 'sanctum')
            ->getJson('/api/v1/marketing-plans/template')
            ->assertStatus(403);
    }

    public function test_show_returns_all_sections_and_edo_metadata(): void
    {
        $plan = $this->makePlan([
            'purpose_executive_summary' => 'Grow the business.',
            'swot_strengths' => "• Loyal customers\n• Good location",
            'target_customer_profiles' => [
                ['product_service' => 'Fruit packs', 'targeted_area' => 'Colombo', 'goals_customers' => 'Families'],
            ],
            'supply_capacities' => [
                ['product_service' => 'Packs', 'demand_nature' => 'High', 'monthly_capacity' => '3,500 packs', 'annual_capacity' => '42,000 packs'],
            ],
            'approval_status' => 'approved',
            'recommended_by' => 'EDO Officer',
            'recommendation_notes' => 'Looks good.',
            'approved_at' => '2026-02-01 10:00:00',
        ]);

        $this->actingAs($this->company, 'sanctum')
            ->getJson("/api/v1/marketing-plans/{$plan->id}")
            ->assertOk()
            ->assertJsonPath('data.business_name', 'Ceylon Pure Agro Foods')
            ->assertJsonPath('data.address_division', 'Gampaha DS Division')
            ->assertJsonPath('data.divisional_secretariat', 'Gampaha DS Division')
            ->assertJsonPath('data.main_product', 'Dehydrated fruit packs')
            ->assertJsonPath('data.plan_period_start', '2026-01-01')
            ->assertJsonPath('data.plan_period_end', '2026-12-31')
            ->assertJsonPath('data.purpose_executive_summary', 'Grow the business.')
            ->assertJsonPath('data.swot_strengths_list', ['Loyal customers', 'Good location'])
            ->assertJsonPath('data.target_customer_profiles.0.targeted_area', 'Colombo')
            ->assertJsonPath('data.supply_capacities.0.monthly_capacity', '3,500 packs')
            ->assertJsonPath('data.approval_status', 'approved')
            ->assertJsonPath('data.recommended_by', 'EDO Officer')
            ->assertJsonPath('data.recommendation_notes', 'Looks good.');

        $this->assertNotNull($this->getJson("/api/v1/marketing-plans/{$plan->id}")->json('data.approved_at'));
    }

    public function test_officer_creates_a_plan_using_api_aliases(): void
    {
        $response = $this->actingAs($this->officer, 'sanctum')
            ->postJson('/api/v1/marketing-plans', [
                'business_name' => 'Api Foods',
                'entrepreneur_name' => 'Api Owner',
                'divisional_secretariat' => 'Colombo DS Division',
                'main_product' => 'Spice gift boxes',
                'plan_period_start' => '2027-01-01',
                'plan_period_end' => '2027-12-31',
                'swot_strengths_list' => ['Loyal customers', '  Good location  '],
                'supply_capacities' => [[
                    'product_service' => 'Gift boxes',
                    'demand_nature' => 'High',
                    'monthly_capacity' => '1,200 boxes',
                    'annual_capacity' => '14,400 boxes',
                ]],
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.business_name', 'Api Foods')
            ->assertJsonPath('data.divisional_secretariat', 'Colombo DS Division')
            ->assertJsonPath('data.main_product', 'Spice gift boxes')
            ->assertJsonPath('data.plan_period_start', '2027-01-01')
            ->assertJsonPath('data.plan_period_end', '2027-12-31')
            ->assertJsonPath('data.approval_status', 'draft')
            ->assertJsonPath('data.swot_strengths_list', ['Loyal customers', 'Good location']);

        $this->assertDatabaseHas('marketing_plans', [
            'business_name' => 'Api Foods',
            'address_division' => 'Colombo DS Division',
            'main_product_service_summary' => 'Spice gift boxes',
            'approval_status' => 'draft',
        ]);

        $plan = MarketingPlan::firstOrFail();
        $this->assertSame("• Loyal customers\n• Good location", $plan->swot_strengths);
        $this->assertSame('1,200 boxes', $plan->supply_capacities[0]['monthly_capacity']);
    }

    public function test_company_user_cannot_create_or_update_a_plan(): void
    {
        $plan = $this->makePlan();

        $this->actingAs($this->company, 'sanctum')
            ->postJson('/api/v1/marketing-plans', ['business_name' => 'Nope'])
            ->assertStatus(403);

        $this->actingAs($this->company, 'sanctum')
            ->patchJson("/api/v1/marketing-plans/{$plan->id}", ['business_name' => 'Nope'])
            ->assertStatus(403);

        $this->assertDatabaseCount('marketing_plans', 1);
        $this->assertSame('Ceylon Pure Agro Foods', $plan->refresh()->business_name);
    }

    public function test_patch_updates_only_the_step_that_was_sent(): void
    {
        $plan = $this->makePlan([
            'purpose_executive_summary' => 'Original purpose',
            'competitive_7ps' => MarketingPlan::default7Ps(),
        ]);

        $this->actingAs($this->officer, 'sanctum')
            ->patchJson("/api/v1/marketing-plans/{$plan->id}", [
                'purpose_executive_summary' => 'Updated step 1',
            ])
            ->assertOk()
            ->assertJsonPath('data.purpose_executive_summary', 'Updated step 1')
            ->assertJsonPath('data.business_name', 'Ceylon Pure Agro Foods')
            ->assertJsonCount(7, 'data.competitive_7ps');

        $plan->refresh();
        $this->assertSame('Updated step 1', $plan->purpose_executive_summary);
        $this->assertSame('Ceylon Pure Agro Foods', $plan->business_name);
        $this->assertCount(7, $plan->competitive_7ps);

        // An alias key updates the mapped column and nothing else.
        $this->actingAs($this->officer, 'sanctum')
            ->patchJson("/api/v1/marketing-plans/{$plan->id}", [
                'main_product' => 'Updated product summary',
            ])
            ->assertOk()
            ->assertJsonPath('data.main_product', 'Updated product summary')
            ->assertJsonPath('data.business_name', 'Ceylon Pure Agro Foods');

        $this->assertSame('Updated product summary', $plan->refresh()->main_product_service_summary);
        $this->assertSame('Updated step 1', $plan->purpose_executive_summary);
    }

    public function test_patch_validates_the_end_date_against_the_stored_start_date(): void
    {
        $plan = $this->makePlan();

        $this->actingAs($this->officer, 'sanctum')
            ->patchJson("/api/v1/marketing-plans/{$plan->id}", [
                'plan_period_end' => '2025-12-31',
            ])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['plan_period_to']]);

        $this->actingAs($this->officer, 'sanctum')
            ->patchJson("/api/v1/marketing-plans/{$plan->id}", [
                'plan_period_end' => '2026-06-30',
            ])
            ->assertOk()
            ->assertJsonPath('data.plan_period_end', '2026-06-30');

        $this->assertSame('2026-06-30', $plan->refresh()->plan_period_to->toDateString());
    }

    public function test_review_workflow_records_recommendation_and_approval(): void
    {
        $plan = $this->makePlan();

        $this->actingAs($this->officer, 'sanctum')
            ->postJson("/api/v1/marketing-plans/{$plan->id}/review", [
                'approval_status' => 'recommended',
                'recommendation_notes' => 'Meets the EDO criteria.',
            ])
            ->assertOk()
            ->assertJsonPath('data.approval_status', 'recommended')
            ->assertJsonPath('data.recommended_by', 'K. Wickramasinghe')
            ->assertJsonPath('data.recommendation_notes', 'Meets the EDO criteria.')
            ->assertJsonPath('data.approved_at', null);

        $this->actingAs($this->officer, 'sanctum')
            ->postJson("/api/v1/marketing-plans/{$plan->id}/review", [
                'approval_status' => 'approved',
                'approval_status_note' => 'ignored',
            ])
            ->assertOk()
            ->assertJsonPath('data.approval_status', 'approved');

        $this->assertNotNull($plan->refresh()->approved_at);

        $this->actingAs($this->officer, 'sanctum')
            ->postJson("/api/v1/marketing-plans/{$plan->id}/review", [
                'approval_status' => 'rejected',
                'recommendation_notes' => 'Budget is unrealistic.',
            ])
            ->assertOk()
            ->assertJsonPath('data.approval_status', 'rejected')
            ->assertJsonPath('data.approved_at', null);

        $this->assertNull($plan->refresh()->approved_at);

        $this->actingAs($this->officer, 'sanctum')
            ->postJson("/api/v1/marketing-plans/{$plan->id}/review", [
                'approval_status' => 'draft',
            ])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['approval_status']]);
    }

    public function test_company_user_cannot_review_a_plan(): void
    {
        $plan = $this->makePlan();

        $this->actingAs($this->company, 'sanctum')
            ->postJson("/api/v1/marketing-plans/{$plan->id}/review", [
                'approval_status' => 'approved',
            ])
            ->assertStatus(403);

        $this->assertSame('draft', $plan->refresh()->approval_status);
    }

    public function test_officer_soft_deletes_a_plan_and_it_disappears_from_the_api(): void
    {
        $plan = $this->makePlan();

        $this->actingAs($this->officer, 'sanctum')
            ->deleteJson("/api/v1/marketing-plans/{$plan->id}")
            ->assertNoContent();

        $this->assertSoftDeleted('marketing_plans', ['id' => $plan->id]);

        $this->actingAs($this->officer, 'sanctum')
            ->getJson("/api/v1/marketing-plans/{$plan->id}")
            ->assertStatus(404);

        $other = $this->makePlan(['business_name' => 'Keep me']);
        $this->actingAs($this->company, 'sanctum')
            ->deleteJson("/api/v1/marketing-plans/{$other->id}")
            ->assertStatus(403);

        $this->assertNotSoftDeleted('marketing_plans', ['id' => $other->id]);
    }

    public function test_validation_errors_use_the_422_envelope(): void
    {
        $this->actingAs($this->officer, 'sanctum')
            ->postJson('/api/v1/marketing-plans', [
                'business_name' => str_repeat('a', 300),
                'email' => 'not-an-email',
                'plan_period_start' => 'not-a-date',
            ])
            ->assertStatus(422)
            ->assertJsonStructure([
                'message',
                // Alias input is normalised to the canonical column key,
                // which is what validation errors refer to.
                'errors' => ['business_name', 'email', 'plan_period_from'],
            ]);
    }

    public function test_clients_cannot_inject_columns_on_create(): void
    {
        $response = $this->actingAs($this->officer, 'sanctum')
            ->postJson('/api/v1/marketing-plans', [
                'id' => 999999,
                'business_name' => 'Injection Co',
                'created_at' => '2000-01-01 00:00:00',
                'deleted_at' => '2000-01-01 00:00:00',
            ]);

        $response->assertStatus(201);

        $plan = MarketingPlan::firstOrFail();

        $this->assertNotSame(999999, $plan->id);
        $this->assertNotSame('2000-01-01 00:00:00', $plan->created_at->toDateTimeString());
        $this->assertNull($plan->deleted_at);
    }
}
