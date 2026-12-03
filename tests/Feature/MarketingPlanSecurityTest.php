<?php

namespace Tests\Feature;

use App\Models\MarketingPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MarketingPlanSecurityTest extends TestCase
{
    use RefreshDatabase;

    public function test_an_officer_can_create_a_plan_and_cannot_inject_columns(): void
    {
        $officer = User::factory()->create(['role' => 'officer']);

        $response = $this->actingAs($officer)->post('/marketing-plan', [
            'business_name' => 'Ceylon Pure Agro Foods',
            'entrepreneur_name' => 'K.A. Sunimal Perera',
            'id' => 999999,
            'created_at' => '2000-01-01 00:00:00',
        ]);

        $plan = MarketingPlan::firstOrFail();

        $response->assertRedirect(route('marketing-plan.show', $plan));

        $this->assertNotSame(999999, $plan->id);
        $this->assertSame('Ceylon Pure Agro Foods', $plan->business_name);
        $this->assertNotSame('2000-01-01 00:00:00', $plan->created_at->toDateTimeString());
    }

    public function test_a_company_user_is_redirected_away_from_creating_a_plan(): void
    {
        $company = User::factory()->create(['role' => 'company']);

        // The web middleware redirects; the API layer returns 403 via policies.
        $this->actingAs($company)
            ->post('/marketing-plan', ['business_name' => 'Nope'])
            ->assertRedirect(route('forecast.index'));

        $this->assertDatabaseCount('marketing_plans', 0);
    }

    public function test_an_officer_can_update_a_single_section_without_wiping_the_rest(): void
    {
        $officer = User::factory()->create(['role' => 'officer']);

        $plan = MarketingPlan::create([
            'business_name' => 'Old Name',
            'purpose_executive_summary' => 'Keep me',
            'approval_status' => 'draft',
        ]);

        $this->actingAs($officer)
            ->put("/marketing-plan/{$plan->id}", ['business_name' => 'New Name'])
            ->assertRedirect(route('marketing-plan.show', $plan));

        $plan->refresh();

        $this->assertSame('New Name', $plan->business_name);
        $this->assertSame('Keep me', $plan->purpose_executive_summary);
    }

    public function test_swot_bullet_lists_are_folded_into_the_text_column(): void
    {
        $officer = User::factory()->create(['role' => 'officer']);

        $this->actingAs($officer)->post('/marketing-plan', [
            'business_name' => 'SWOT Co',
            'swot_strengths_list' => ['Loyal customers', '  Good location  '],
        ])->assertRedirect();

        $plan = MarketingPlan::firstOrFail();

        $this->assertSame("• Loyal customers\n• Good location", $plan->swot_strengths);
    }

    public function test_free_text_capacity_values_are_accepted(): void
    {
        $officer = User::factory()->create(['role' => 'officer']);

        $this->actingAs($officer)->post('/marketing-plan', [
            'business_name' => 'Capacity Co',
            'supply_capacities' => [[
                'product_service' => 'Dehydrated fruit packs',
                'demand_nature' => 'High',
                'monthly_capacity' => '3,500 packs',
                'annual_capacity' => '42,000 packs / Rs. 16,800,000',
            ]],
        ])->assertSessionHasNoErrors();

        $plan = MarketingPlan::firstOrFail();

        $this->assertSame('3,500 packs', $plan->supply_capacities[0]['monthly_capacity']);
    }

    public function test_plans_are_soft_deleted(): void
    {
        $officer = User::factory()->create(['role' => 'officer']);
        $plan = MarketingPlan::create(['business_name' => 'Delete me']);

        $this->actingAs($officer)
            ->delete("/marketing-plan/{$plan->id}")
            ->assertRedirect(route('marketing-plan.index'));

        $this->assertSoftDeleted('marketing_plans', ['id' => $plan->id]);
    }
}
