<?php

namespace Tests\Feature;

use App\Models\Rep;
use App\Models\Sale;
use App\Models\SalesGoal;
use App\Services\ForecastService;
use App\Support\TargetMath;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ForecastServiceTest extends TestCase
{
    use RefreshDatabase;

    private Rep $rep;
    private SalesGoal $goal;

    protected function setUp(): void
    {
        parent::setUp();

        $this->rep = Rep::create(['name' => 'Nimal Perera']);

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

    private function sale(string $soldAt, int $amount): void
    {
        Sale::create([
            'rep_id' => $this->rep->id,
            'amount' => $amount,
            'sold_at' => $soldAt,
        ]);
    }

    public function test_achievement_is_capped_at_the_simulated_date(): void
    {
        $this->sale('2027-01-05 10:00:00', 9000);
        $this->sale('2027-01-12 15:30:00', 7000);
        $this->sale('2027-01-20 09:00:00', 5000);   // after the simulated date

        $grid = app(ForecastService::class)->grid($this->goal, Carbon::parse('2027-01-15'));

        $january = $grid['cells'][0];

        $this->assertSame('current', $january['phase']);
        $this->assertSame(16000, $january['achieved']);
        $this->assertSame('Remaining 14,000 / 30,000', $january['label']);
        $this->assertSame(16, $january['daysLeft']);
        $this->assertSame(16000, $grid['achieved']);
        $this->assertSame(344000, $grid['remainingAnnual']);
    }

    public function test_a_completed_month_counts_the_full_total(): void
    {
        $this->sale('2027-01-05 10:00:00', 9000);
        $this->sale('2027-01-20 09:00:00', 5000);

        $grid = app(ForecastService::class)->grid($this->goal, Carbon::parse('2027-03-10'));

        $this->assertSame('past', $grid['cells'][0]['phase']);
        $this->assertSame(14000, $grid['cells'][0]['achieved']);
        $this->assertSame(0, $grid['cells'][1]['achieved']);

        // January is past, March is current: 10 months left (Mar - Dec).
        $this->assertSame(10, $grid['monthsLeft']);
    }

    public function test_future_months_never_show_achievement(): void
    {
        $this->sale('2027-06-01 10:00:00', 10000);

        $grid = app(ForecastService::class)->grid($this->goal, Carbon::parse('2027-02-01'));

        $this->assertSame(0, $grid['cells'][5]['achieved']);
        $this->assertSame('future', $grid['cells'][5]['phase']);
    }

    public function test_the_grid_uses_a_constant_number_of_sales_queries(): void
    {
        for ($m = 1; $m <= 12; $m++) {
            $this->sale(sprintf('2027-%02d-10 10:00:00', $m), 1000);
        }

        $salesQueries = 0;

        \DB::listen(function ($query) use (&$salesQueries) {
            if (str_contains(strtolower($query->sql), 'from "sales"')
                || str_contains(strtolower($query->sql), 'from `sales`')
                || str_contains(strtolower($query->sql), 'from sales')) {
                $salesQueries++;
            }
        });

        app(ForecastService::class)->grid($this->goal, Carbon::parse('2027-06-15'));

        $this->assertLessThanOrEqual(2, $salesQueries);
    }

    public function test_year_achieved_is_capped_at_the_as_of_date(): void
    {
        $this->sale('2027-01-05 10:00:00', 9000);
        $this->sale('2027-12-31 23:00:00', 1000);
        $this->sale('2026-12-31 23:00:00', 5000);   // outside the goal year

        // The 2027 goal is in the future relative to "now" (Nov 2026).
        $this->assertSame(0, app(ForecastService::class)->yearAchieved($this->goal));

        // Simulating a date after the year counts the whole year only.
        $this->assertSame(10000, app(ForecastService::class)->yearAchieved($this->goal, Carbon::parse('2028-01-01')));

        // Mid-year simulation only counts what had happened by then.
        $this->assertSame(9000, app(ForecastService::class)->yearAchieved($this->goal, Carbon::parse('2027-06-30')));
    }
}
