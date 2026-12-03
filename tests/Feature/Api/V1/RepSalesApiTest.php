<?php

namespace Tests\Feature\Api\V1;

use App\Models\Rep;
use App\Models\Sale;
use App\Models\SalesGoal;
use App\Models\User;
use App\Support\TargetMath;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RepSalesApiTest extends TestCase
{
    use RefreshDatabase;

    private User $company;

    private User $officer;

    private User $repUser;

    private User $otherRepUser;

    private Rep $rep;

    private Rep $otherRep;

    private SalesGoal $goal;

    protected function setUp(): void
    {
        parent::setUp();

        $this->company = User::factory()->create(['role' => 'company']);
        $this->officer = User::factory()->create(['role' => 'officer']);
        $this->repUser = User::factory()->create(['role' => 'rep', 'name' => 'Nimal User']);
        $this->otherRepUser = User::factory()->create(['role' => 'rep']);

        $this->rep = Rep::create(['name' => 'Nimal Perera', 'user_id' => $this->repUser->id]);
        $this->otherRep = Rep::create(['name' => 'Kasun Silva', 'user_id' => $this->otherRepUser->id]);

        $this->goal = SalesGoal::create([
            'rep_id' => $this->rep->id,
            'title' => '2027 Sales Income Goal',
            'year' => 2027,
            'baseline_amount' => 100000,
            'target_amount' => 360000,
        ]);

        foreach (TargetMath::evenSplit(360000, 12) as $i => $amount) {
            $this->goal->months()->create([
                'month' => $i + 1,
                'target_amount' => $amount,
                'is_fixed' => false,
            ]);
        }
    }

    public function test_reps_list_is_visible_to_company_and_officer_only(): void
    {
        $this->actingAs($this->company, 'sanctum')
            ->getJson('/api/v1/reps')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonStructure([
                'data' => [['id', 'name', 'user_id', 'user' => ['id', 'name', 'email']]],
            ])
            ->assertJsonFragment(['name' => 'Nimal Perera']);

        $this->actingAs($this->officer, 'sanctum')
            ->getJson('/api/v1/reps')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_guests_and_reps_cannot_list_reps(): void
    {
        $this->getJson('/api/v1/reps')->assertStatus(401);

        $this->actingAs($this->repUser, 'sanctum')
            ->getJson('/api/v1/reps')
            ->assertStatus(403);
    }

    public function test_a_rep_can_list_and_record_their_own_sales(): void
    {
        $response = $this->actingAs($this->repUser, 'sanctum')
            ->postJson('/api/v1/reps/me/sales', [
                'amount' => 9000,
                'sold_at' => '2027-01-05 10:00:00',
                'note' => 'First order',
                'product' => 'Dehydrated mango packs',
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.rep_id', $this->rep->id)
            ->assertJsonPath('data.amount', 9000)
            ->assertJsonPath('data.note', 'First order')
            ->assertJsonPath('data.product', 'Dehydrated mango packs')
            ->assertJsonPath('data.rep.name', 'Nimal Perera');

        $this->assertDatabaseHas('sales', [
            'rep_id' => $this->rep->id,
            'amount' => 9000,
            'note' => 'First order',
        ]);

        $this->actingAs($this->repUser, 'sanctum')
            ->getJson('/api/v1/reps/me/sales')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.amount', 9000)
            ->assertJsonPath('meta.total', 1);

        $this->actingAs($this->repUser, 'sanctum')
            ->getJson("/api/v1/reps/{$this->rep->id}/sales")
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->actingAs($this->repUser, 'sanctum')
            ->getJson("/api/v1/reps/{$this->otherRep->id}/sales")
            ->assertStatus(403);
    }

    public function test_recording_a_sale_updates_the_forecast_immediately(): void
    {
        $this->actingAs($this->repUser, 'sanctum')
            ->postJson('/api/v1/reps/me/sales', [
                'amount' => 9000,
                'sold_at' => '2027-01-05 10:00:00',
            ])
            ->assertStatus(201);

        $this->actingAs($this->repUser, 'sanctum')
            ->postJson('/api/v1/reps/me/sales', [
                'amount' => 7000,
                'sold_at' => '2027-01-12 15:30:00',
            ])
            ->assertStatus(201);

        // After the simulated date: must not be counted.
        $this->actingAs($this->repUser, 'sanctum')
            ->postJson('/api/v1/reps/me/sales', [
                'amount' => 5000,
                'sold_at' => '2027-01-20 09:00:00',
            ])
            ->assertStatus(201);

        $this->actingAs($this->repUser, 'sanctum')
            ->getJson("/api/v1/goals/{$this->goal->id}?as_of=2027-01-15")
            ->assertOk()
            ->assertJsonPath('data.summary.achieved', 16000)
            ->assertJsonPath('data.summary.remainingAnnual', 344000)
            ->assertJsonPath('data.cells.0.achieved', 16000)
            ->assertJsonPath('data.cells.0.label', 'Remaining 14,000 / 30,000');
    }

    public function test_company_can_list_and_record_sales_for_a_rep(): void
    {
        $this->actingAs($this->company, 'sanctum')
            ->postJson("/api/v1/reps/{$this->rep->id}/sales", [
                'amount' => 12500,
                'sold_at' => '2027-02-10 11:00:00',
                'note' => 'Recorded by the manager',
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.rep_id', $this->rep->id)
            ->assertJsonPath('data.amount', 12500);

        $this->actingAs($this->company, 'sanctum')
            ->getJson("/api/v1/reps/{$this->rep->id}/sales")
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->actingAs($this->company, 'sanctum')
            ->getJson("/api/v1/reps/{$this->otherRep->id}/sales")
            ->assertOk()
            ->assertJsonCount(0, 'data');

        $this->assertDatabaseHas('sales', [
            'rep_id' => $this->rep->id,
            'amount' => 12500,
        ]);
    }

    public function test_company_cannot_use_the_me_endpoints(): void
    {
        $this->actingAs($this->company, 'sanctum')
            ->getJson('/api/v1/reps/me/sales')
            ->assertStatus(403)
            ->assertJsonPath('message', 'No sales rep profile is linked to this account.');

        $this->actingAs($this->company, 'sanctum')
            ->postJson('/api/v1/reps/me/sales', ['amount' => 1000])
            ->assertStatus(403);
    }

    public function test_officer_can_list_reps_but_cannot_touch_their_sales(): void
    {
        $this->actingAs($this->officer, 'sanctum')
            ->getJson("/api/v1/reps/{$this->rep->id}/sales")
            ->assertStatus(403);

        $this->actingAs($this->officer, 'sanctum')
            ->postJson("/api/v1/reps/{$this->rep->id}/sales", ['amount' => 1000])
            ->assertStatus(403);
    }

    public function test_sale_validation_uses_the_422_envelope(): void
    {
        $this->actingAs($this->repUser, 'sanctum')
            ->postJson('/api/v1/reps/me/sales', ['amount' => 0])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['amount']]);

        $this->actingAs($this->repUser, 'sanctum')
            ->postJson('/api/v1/reps/me/sales', [])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['amount']]);

        $this->actingAs($this->repUser, 'sanctum')
            ->postJson('/api/v1/reps/me/sales', [
                'amount' => 1000,
                'sold_at' => 'not-a-date',
                'note' => str_repeat('a', 300),
            ])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['sold_at', 'note']]);
    }

    public function test_sales_list_filters_by_date_range_and_paginates(): void
    {
        Sale::create(['rep_id' => $this->rep->id, 'amount' => 1000, 'sold_at' => '2027-01-05 10:00:00']);
        Sale::create(['rep_id' => $this->rep->id, 'amount' => 2000, 'sold_at' => '2027-02-10 10:00:00']);
        Sale::create(['rep_id' => $this->rep->id, 'amount' => 3000, 'sold_at' => '2027-03-15 10:00:00']);
        Sale::create(['rep_id' => $this->otherRep->id, 'amount' => 9999, 'sold_at' => '2027-02-11 10:00:00']);

        $this->actingAs($this->repUser, 'sanctum')
            ->getJson('/api/v1/reps/me/sales?from=2027-02-01&to=2027-02-28')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.amount', 2000)
            ->assertJsonPath('meta.total', 1);

        $this->actingAs($this->repUser, 'sanctum')
            ->getJson('/api/v1/reps/me/sales?per_page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.last_page', 2)
            // Newest first.
            ->assertJsonPath('data.0.amount', 3000)
            ->assertJsonPath('data.1.amount', 2000);

        $this->actingAs($this->repUser, 'sanctum')
            ->getJson('/api/v1/reps/me/sales?from=not-a-date')
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['from']]);
    }
}
