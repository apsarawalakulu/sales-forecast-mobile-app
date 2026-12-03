<?php

namespace Tests\Feature\Api\V1;

use App\Models\CompanyGoal;
use App\Models\Rep;
use App\Models\Sale;
use App\Models\SalesGoal;
use App\Models\User;
use App\Support\TargetMath;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SalesGoalApiTest extends TestCase
{
    use RefreshDatabase;

    private User $company;

    private User $officer;

    private User $repUser;

    private User $otherRepUser;

    private Rep $rep;

    private Rep $otherRep;

    protected function setUp(): void
    {
        parent::setUp();

        $this->company = User::factory()->create(['role' => 'company']);
        $this->officer = User::factory()->create(['role' => 'officer']);
        $this->repUser = User::factory()->create(['role' => 'rep', 'name' => 'Nimal User']);
        $this->otherRepUser = User::factory()->create(['role' => 'rep']);

        $this->rep = Rep::create(['name' => 'Nimal Perera', 'user_id' => $this->repUser->id]);
        $this->otherRep = Rep::create(['name' => 'Kasun Silva', 'user_id' => $this->otherRepUser->id]);
    }

    private function makeGoal(Rep $rep, int $year = 2027, int $target = 360000, int $baseline = 0): SalesGoal
    {
        $goal = SalesGoal::create([
            'rep_id' => $rep->id,
            'title' => "{$year} Sales Income Goal",
            'year' => $year,
            'baseline_amount' => $baseline,
            'target_amount' => $target,
        ]);

        foreach (TargetMath::evenSplit($target, 12) as $i => $amount) {
            $goal->months()->create([
                'month' => $i + 1,
                'target_amount' => $amount,
                'is_fixed' => false,
            ]);
        }

        return $goal;
    }

    private function sale(Rep $rep, string $soldAt, int $amount): Sale
    {
        return Sale::create([
            'rep_id' => $rep->id,
            'amount' => $amount,
            'sold_at' => $soldAt,
        ]);
    }

    public function test_guests_cannot_read_goals(): void
    {
        $this->getJson('/api/v1/goals')
            ->assertStatus(401)
            ->assertJsonPath('message', 'Unauthenticated.');
    }

    public function test_index_returns_company_and_rep_goals_with_progress(): void
    {
        $this->travelTo(Carbon::parse('2027-03-15 12:00:00'));

        $goalA = $this->makeGoal($this->rep, 2027, 300000);
        $goalB = $this->makeGoal($this->otherRep, 2027, 300000);

        CompanyGoal::create([
            'title' => '2027 Company Goal',
            'year' => 2027,
            'total_annual_target' => 600000,
            'products' => [['name' => 'Dehydrated fruit packs', 'annual_target' => 600000]],
            'assigned_rep_ids' => [$this->rep->id, $this->otherRep->id],
        ]);

        $this->sale($this->rep, '2027-02-10 10:00:00', 50000);

        $response = $this->actingAs($this->company, 'sanctum')
            ->getJson('/api/v1/goals')
            ->assertOk()
            ->assertJsonCount(2, 'data.goals')
            ->assertJsonCount(1, 'data.company_goals');

        $goals = collect($response->json('data.goals'));

        $this->assertSame(50000, $goals->firstWhere('id', $goalA->id)['achieved']);
        $this->assertSame(16, $goals->firstWhere('id', $goalA->id)['progress_pct']);
        $this->assertSame(0, $goals->firstWhere('id', $goalB->id)['achieved']);

        $companyGoal = $response->json('data.company_goals.0');
        $this->assertSame(50000, $companyGoal['achieved']);
        $this->assertSame(8, $companyGoal['progress_pct']);
        $this->assertSame(600000, $companyGoal['total_annual_target']);
        $this->assertSame(
            [$this->rep->id, $this->otherRep->id],
            $companyGoal['assigned_rep_ids']
        );
    }

    public function test_a_rep_only_sees_their_own_goal_and_assigned_company_goals(): void
    {
        $ownGoal = $this->makeGoal($this->rep);
        $otherGoal = $this->makeGoal($this->otherRep);

        $ownCompanyGoal = CompanyGoal::create([
            'title' => 'Assigned to Nimal',
            'year' => 2027,
            'total_annual_target' => 120000,
            'products' => [],
            'assigned_rep_ids' => [$this->rep->id],
        ]);

        CompanyGoal::create([
            'title' => 'Assigned to Kasun',
            'year' => 2027,
            'total_annual_target' => 120000,
            'products' => [],
            'assigned_rep_ids' => [$this->otherRep->id],
        ]);

        $this->actingAs($this->repUser, 'sanctum')
            ->getJson('/api/v1/goals')
            ->assertOk()
            ->assertJsonCount(1, 'data.goals')
            ->assertJsonPath('data.goals.0.id', $ownGoal->id)
            ->assertJsonCount(1, 'data.company_goals')
            ->assertJsonPath('data.company_goals.0.id', $ownCompanyGoal->id);

        $this->actingAs($this->repUser, 'sanctum')
            ->getJson("/api/v1/goals/{$ownGoal->id}")
            ->assertOk();

        $this->actingAs($this->repUser, 'sanctum')
            ->getJson("/api/v1/goals/{$otherGoal->id}")
            ->assertStatus(403);

        // Company management still sees everything.
        $this->actingAs($this->company, 'sanctum')
            ->getJson('/api/v1/goals')
            ->assertOk()
            ->assertJsonCount(2, 'data.goals')
            ->assertJsonCount(2, 'data.company_goals');
    }

    public function test_show_returns_the_grid_capped_at_as_of(): void
    {
        $goal = $this->makeGoal($this->rep, 2027, 360000, 100000);

        $this->sale($this->rep, '2027-01-05 10:00:00', 9000);
        $this->sale($this->rep, '2027-01-12 15:30:00', 7000);
        $this->sale($this->rep, '2027-01-20 09:00:00', 5000);   // after as_of

        $this->actingAs($this->company, 'sanctum')
            ->getJson("/api/v1/goals/{$goal->id}?as_of=2027-01-15")
            ->assertOk()
            ->assertJsonPath('data.as_of', '2027-01-15')
            ->assertJsonCount(12, 'data.cells')
            ->assertJsonPath('data.cells.0.phase', 'current')
            ->assertJsonPath('data.cells.0.achieved', 16000)
            ->assertJsonPath('data.cells.0.label', 'Remaining 14,000 / 30,000')
            ->assertJsonPath('data.cells.0.daysLeft', 16)
            ->assertJsonPath('data.summary.annualTarget', 360000)
            ->assertJsonPath('data.summary.achieved', 16000)
            ->assertJsonPath('data.summary.remainingAnnual', 344000)
            ->assertJsonPath('data.goal.rep.name', 'Nimal Perera')
            ->assertJsonCount(12, 'data.goal.months');

        $this->actingAs($this->company, 'sanctum')
            ->getJson("/api/v1/goals/{$goal->id}?as_of=not-a-date")
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['as_of']]);
    }

    public function test_company_creates_a_single_goal_with_twelve_equal_months(): void
    {
        $response = $this->actingAs($this->company, 'sanctum')
            ->postJson('/api/v1/goals', [
                'rep_id' => $this->rep->id,
                'title' => '2027 Sales Income Goal',
                'year' => 2027,
                'baseline_amount' => 100000,
                'target_amount' => 360000,
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.rep_id', $this->rep->id)
            ->assertJsonPath('data.rep.name', 'Nimal Perera')
            ->assertJsonPath('data.target_amount', 360000)
            ->assertJsonPath('data.baseline_amount', 100000)
            ->assertJsonCount(12, 'data.months');

        $this->assertSame(
            360000,
            array_sum(array_column($response->json('data.months'), 'target_amount'))
        );

        $this->assertDatabaseHas('sales_goals', [
            'rep_id' => $this->rep->id,
            'year' => 2027,
            'target_amount' => 360000,
        ]);

        $this->actingAs($this->company, 'sanctum')
            ->postJson('/api/v1/goals', [
                'rep_id' => $this->rep->id,
                'title' => 'Duplicate',
                'year' => 2027,
                'target_amount' => 1000,
            ])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['year']]);

        $this->actingAs($this->officer, 'sanctum')
            ->postJson('/api/v1/goals', [
                'rep_id' => $this->rep->id,
                'title' => 'Officer attempt',
                'year' => 2028,
                'target_amount' => 1000,
            ])
            ->assertStatus(403);

        $this->actingAs($this->repUser, 'sanctum')
            ->postJson('/api/v1/goals', [
                'rep_id' => $this->rep->id,
                'title' => 'Rep attempt',
                'year' => 2028,
                'target_amount' => 1000,
            ])
            ->assertStatus(403);
    }

    public function test_company_cascade_creates_a_company_goal_and_rep_targets(): void
    {
        $monthly = array_combine(range(1, 12), array_fill(0, 12, 10000));

        $response = $this->actingAs($this->company, 'sanctum')
            ->postJson('/api/v1/company-goals', [
                'company_title' => '2027 Company Sales Goal',
                'year' => 2027,
                'rep_ids' => [$this->rep->id, $this->otherRep->id],
                'products' => [
                    ['name' => 'Dehydrated Fruit', 'annual_target' => 120000, 'months' => $monthly],
                    ['name' => 'Herbal Tea', 'annual_target' => 120000, 'months' => $monthly],
                ],
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.company_goal.title', '2027 Company Sales Goal')
            ->assertJsonPath('data.company_goal.total_annual_target', 240000)
            ->assertJsonPath('data.company_goal.assigned_rep_ids', [$this->rep->id, $this->otherRep->id])
            ->assertJsonCount(2, 'data.company_goal.products')
            ->assertJsonCount(2, 'data.goals');

        foreach ($response->json('data.goals') as $goal) {
            $this->assertSame(120000, $goal['target_amount']);
            $this->assertCount(12, $goal['months']);
            $this->assertTrue($goal['months'][0]['is_fixed']);
        }

        $this->assertDatabaseCount('company_goals', 1);
        $this->assertDatabaseCount('sales_goals', 2);

        // Each rep's monthly target is half of the 20,000/month company total.
        $this->assertDatabaseHas('sales_goals', [
            'rep_id' => $this->rep->id,
            'year' => 2027,
            'target_amount' => 120000,
        ]);

        $this->actingAs($this->company, 'sanctum')
            ->getJson('/api/v1/goals')
            ->assertOk()
            ->assertJsonCount(1, 'data.company_goals')
            ->assertJsonCount(2, 'data.goals');
    }

    public function test_month_update_rebalances_unfixed_months(): void
    {
        $goal = $this->makeGoal($this->rep, 2027, 240000);

        $targets = array_fill(1, 12, 20000);
        $targets[4] = 35000;    // New Year
        $targets[12] = 45000;   // Christmas

        $response = $this->actingAs($this->company, 'sanctum')
            ->putJson("/api/v1/goals/{$goal->id}/months", [
                'targets' => $targets,
                'fixed' => [4 => true, 12 => true],
                'as_of' => '2027-06-15',
            ]);

        $response->assertOk()
            ->assertJsonPath('message', 'Monthly targets saved.')
            ->assertJsonPath('data.as_of', '2027-06-15')
            ->assertJsonPath('data.summary.allocated', 240000)
            ->assertJsonPath('data.summary.diff', 0);

        $months = collect($response->json('data.goal.months'))->keyBy('month');

        $this->assertSame(35000, $months[4]['target_amount']);
        $this->assertTrue($months[4]['is_fixed']);
        $this->assertSame(45000, $months[12]['target_amount']);
        $this->assertTrue($months[12]['is_fixed']);
        $this->assertSame(16000, $months[1]['target_amount']);
        $this->assertFalse($months[1]['is_fixed']);
        $this->assertSame(
            240000,
            $months->sum('target_amount')
        );
    }

    public function test_month_update_returns_422_when_fixed_months_exceed_the_goal(): void
    {
        $goal = $this->makeGoal($this->rep, 2027, 100000);

        $targets = array_fill(1, 12, 0);
        $targets[1] = 80000;
        $targets[2] = 80000;

        $response = $this->actingAs($this->company, 'sanctum')
            ->putJson("/api/v1/goals/{$goal->id}/months", [
                'targets' => $targets,
                'fixed' => [1 => true, 2 => true],
            ]);

        $response->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['rebalance']]);

        $this->assertStringContainsString('exceed the annual goal', $response->json('message'));
        $this->assertStringContainsString('exceed the annual goal', $response->json('errors.rebalance.0'));

        // Nothing was written.
        $this->assertSame(
            8334,
            $goal->months()->where('month', 1)->value('target_amount')
        );
    }

    public function test_goal_delete_is_a_soft_delete(): void
    {
        $goal = $this->makeGoal($this->rep);

        $this->actingAs($this->company, 'sanctum')
            ->deleteJson("/api/v1/goals/{$goal->id}")
            ->assertNoContent();

        $this->assertSoftDeleted('sales_goals', ['id' => $goal->id]);

        $this->actingAs($this->company, 'sanctum')
            ->getJson("/api/v1/goals/{$goal->id}")
            ->assertStatus(404);

        $other = $this->makeGoal($this->otherRep);

        $this->actingAs($this->repUser, 'sanctum')
            ->deleteJson("/api/v1/goals/{$other->id}")
            ->assertStatus(403);

        $this->assertNotSoftDeleted('sales_goals', ['id' => $other->id]);
    }

    public function test_a_rep_cannot_manage_goals(): void
    {
        $goal = $this->makeGoal($this->rep);

        $this->actingAs($this->repUser, 'sanctum')
            ->postJson('/api/v1/company-goals', [
                'company_title' => 'Nope',
                'year' => 2027,
                'products' => [['name' => 'Thing', 'annual_target' => 1000]],
            ])
            ->assertStatus(403);

        $this->actingAs($this->repUser, 'sanctum')
            ->putJson("/api/v1/goals/{$goal->id}/months", [
                'targets' => array_fill(1, 12, 1),
            ])
            ->assertStatus(403);

        $this->actingAs($this->repUser, 'sanctum')
            ->deleteJson("/api/v1/goals/{$goal->id}")
            ->assertStatus(403);
    }

    public function test_officer_can_view_but_not_manage_goals(): void
    {
        $goal = $this->makeGoal($this->rep);

        $this->actingAs($this->officer, 'sanctum')
            ->getJson('/api/v1/goals')
            ->assertOk();

        $this->actingAs($this->officer, 'sanctum')
            ->getJson("/api/v1/goals/{$goal->id}?as_of=2027-01-15")
            ->assertOk();

        $this->actingAs($this->officer, 'sanctum')
            ->putJson("/api/v1/goals/{$goal->id}/months", [
                'targets' => array_fill(1, 12, 1),
            ])
            ->assertStatus(403);

        $this->actingAs($this->officer, 'sanctum')
            ->deleteJson("/api/v1/goals/{$goal->id}")
            ->assertStatus(403);
    }

    public function test_goal_validation_uses_the_422_envelope(): void
    {
        $this->actingAs($this->company, 'sanctum')
            ->postJson('/api/v1/goals', [])
            ->assertStatus(422)
            ->assertJsonStructure([
                'message',
                'errors' => ['rep_id', 'title', 'year', 'target_amount'],
            ]);

        $goal = $this->makeGoal($this->rep);

        $this->actingAs($this->company, 'sanctum')
            ->putJson("/api/v1/goals/{$goal->id}/months", [
                'targets' => array_fill(1, 11, 1000),
            ])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['targets']]);

        // Mobile-friendly plain list: index 0 => January, fixed as a list.
        $fixedList = array_fill(0, 12, false);
        $fixedList[3] = true; // April

        $listResponse = $this->actingAs($this->company, 'sanctum')
            ->putJson("/api/v1/goals/{$goal->id}/months", [
                'targets' => array_fill(0, 12, 1000),
                'fixed' => $fixedList,
            ]);

        $listResponse->assertOk()
            // The annual goal is still 360,000: April keeps its fixed 1,000 and
            // the remaining 359,000 is shared by the other 11 months.
            ->assertJsonPath('data.summary.allocated', 360000)
            ->assertJsonPath('data.summary.diff', 0);

        $months = collect($listResponse->json('data.goal.months'))->keyBy('month');
        $this->assertSame(1000, $months[4]['target_amount']);
        $this->assertTrue($months[4]['is_fixed']);
        $this->assertFalse($months[1]['is_fixed']);
        $this->assertSame(360000, $months->sum('target_amount'));

        // Twelve values that do not cover months 1..12.
        $badKeys = array_combine(array_merge(range(1, 11), [13]), array_fill(0, 12, 1000));

        $this->actingAs($this->company, 'sanctum')
            ->putJson("/api/v1/goals/{$goal->id}/months", [
                'targets' => $badKeys,
            ])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['targets']]);

        $this->actingAs($this->company, 'sanctum')
            ->putJson("/api/v1/goals/{$goal->id}/months", [
                'targets' => array_fill(1, 12, 1000),
                'as_of' => 'not-a-date',
            ])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['as_of']]);
    }
}
