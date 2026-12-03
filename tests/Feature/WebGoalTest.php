<?php

namespace Tests\Feature;

use App\Models\CompanyGoal;
use App\Models\Rep;
use App\Models\SalesGoal;
use App\Models\User;
use App\Support\TargetMath;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The web forecast screens and the API now share GoalService. These tests
 * guard the web write paths that the refactor moved into the service.
 */
class WebGoalTest extends TestCase
{
    use RefreshDatabase;

    private User $company;

    private Rep $rep;

    private Rep $otherRep;

    protected function setUp(): void
    {
        parent::setUp();

        $this->company = User::factory()->create(['role' => 'company']);
        $this->rep = Rep::create(['name' => 'Nimal Perera']);
        $this->otherRep = Rep::create(['name' => 'Kasun Silva']);
    }

    private function makeGoal(int $target = 240000, int $year = 2027): SalesGoal
    {
        $goal = SalesGoal::create([
            'rep_id' => $this->rep->id,
            'title' => '2027 Sales Income Goal',
            'year' => $year,
            'baseline_amount' => 0,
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

    public function test_web_goal_creation_splits_the_target_over_twelve_months(): void
    {
        $this->actingAs($this->company)
            ->post('/forecast', [
                'rep_id' => $this->rep->id,
                'title' => '2027 Sales Income Goal',
                'year' => 2027,
                'baseline_amount' => 0,
                'target_amount' => 120000,
            ])
            ->assertRedirect();

        $goal = SalesGoal::firstOrFail();

        $this->assertCount(12, $goal->months);
        $this->assertSame(120000, (int) $goal->months()->sum('target_amount'));
    }

    public function test_web_monthly_update_rebalances_and_redirects_to_the_goal(): void
    {
        $goal = $this->makeGoal(240000);

        $targets = array_fill(1, 12, 20000);
        $targets[4] = 35000;
        $targets[12] = 45000;

        $this->actingAs($this->company)
            ->put("/forecast/{$goal->id}/months", [
                'targets' => $targets,
                'fixed' => [4 => true, 12 => true],
                'as_of' => '2027-06-15',
            ])
            ->assertRedirect(route('forecast.show', [
                'goal' => $goal->id,
                'as_of' => '2027-06-15',
            ]))
            ->assertSessionHas('status', 'Monthly targets saved.');

        $this->assertSame(35000, (int) $goal->months()->where('month', 4)->value('target_amount'));
        $this->assertSame(45000, (int) $goal->months()->where('month', 12)->value('target_amount'));
        $this->assertSame(16000, (int) $goal->months()->where('month', 1)->value('target_amount'));
        $this->assertSame(240000, (int) $goal->months()->sum('target_amount'));
    }

    public function test_web_monthly_update_reports_rebalance_errors_without_writing(): void
    {
        $goal = $this->makeGoal(100000);

        $targets = array_fill(1, 12, 0);
        $targets[1] = 80000;
        $targets[2] = 80000;

        $this->actingAs($this->company)
            ->put("/forecast/{$goal->id}/months", [
                'targets' => $targets,
                'fixed' => [1 => true, 2 => true],
            ])
            ->assertSessionHasErrors('rebalance');

        $this->assertSame(8334, (int) $goal->months()->where('month', 1)->value('target_amount'));
    }

    public function test_web_company_cascade_creates_company_and_rep_goals(): void
    {
        $monthly = array_combine(range(1, 12), array_fill(0, 12, 10000));

        $this->actingAs($this->company)
            ->post('/forecast', [
                'goal_mode' => 'company',
                'company_title' => '2027 Company Goal',
                'year' => 2027,
                'rep_ids' => [$this->rep->id, $this->otherRep->id],
                'products' => [
                    ['name' => 'Dehydrated Fruit', 'annual_target' => 120000, 'months' => $monthly],
                ],
            ])
            ->assertRedirect(route('forecast.index'));

        $this->assertDatabaseCount('company_goals', 1);
        $this->assertDatabaseCount('sales_goals', 2);

        $companyGoal = CompanyGoal::firstOrFail();
        $this->assertSame(120000, (int) $companyGoal->total_annual_target);

        foreach (SalesGoal::all() as $goal) {
            $this->assertSame(60000, (int) $goal->target_amount);
            $this->assertSame(12, $goal->months()->count());
        }
    }
}
