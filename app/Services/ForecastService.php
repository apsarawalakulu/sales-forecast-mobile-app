<?php

namespace App\Services;

use App\Models\Sale;
use App\Models\SalesGoal;
use App\Support\TargetMath;
use Carbon\Carbon;
use Carbon\CarbonInterface;

class ForecastService
{
    /**
     * THE ONLY PLACE that reads actual sales income.
     * When you plug this into your real system, change this one query
     * (e.g. sum paid invoices for the rep between $from and $to).
     */
    public function achievedBetween(int $repId, CarbonInterface $from, CarbonInterface $to): int
    {
        return (int) Sale::where('rep_id', $repId)
            ->whereBetween('sold_at', [$from, $to])
            ->sum('amount');
    }

    /**
     * Achievement for the goal year, capped at $asOf (defaults to now) so the
     * list column and the detail screen agree with each other.
     */
    public function yearAchieved(SalesGoal $goal, ?CarbonInterface $asOf = null): int
    {
        return $this->yearAchievedForReps([(int) $goal->rep_id], (int) $goal->year, $asOf);
    }

    /**
     * Combined achievement for a set of reps in one year, capped at $asOf.
     * Used by company goals, whose target is split across assigned reps.
     *
     * @param  array<int,int|string>  $repIds
     */
    public function yearAchievedForReps(array $repIds, int $year, ?CarbonInterface $asOf = null): int
    {
        $repIds = array_values(array_unique(array_map('intval', $repIds)));

        if ($repIds === []) {
            return 0;
        }

        $from = Carbon::create($year, 1, 1)->startOfDay();
        $to = Carbon::create($year, 12, 31)->endOfDay();
        $asOf = ($asOf ?? Carbon::now())->copy();

        if ($asOf->lt($to)) {
            $to = $asOf->endOfDay();
        }

        if ($to->lt($from)) {
            return 0;
        }

        return (int) Sale::whereIn('rep_id', $repIds)
            ->whereBetween('sold_at', [$from, $to])
            ->sum('amount');
    }

    /**
     * Monthly sales totals for one rep/year, fetched with a single query and
     * grouped in PHP so the same code works on SQLite, MySQL and PostgreSQL.
     *
     * @return array<int,int> month (1-12) => achieved amount
     */
    protected function monthlyAchieved(int $repId, int $year): array
    {
        $start = Carbon::create($year, 1, 1)->startOfDay();
        $end = Carbon::create($year, 12, 31)->endOfDay();

        $rows = Sale::where('rep_id', $repId)
            ->whereBetween('sold_at', [$start, $end])
            ->get(['amount', 'sold_at']);

        $totals = array_fill(1, 12, 0);

        foreach ($rows as $row) {
            $month = (int) $row->sold_at->month;
            if ($month >= 1 && $month <= 12) {
                $totals[$month] += (int) $row->amount;
            }
        }

        return $totals;
    }

    /**
     * Build the 12-month grid plus the summary numbers.
     * $asOf is "today" - the page lets you simulate other dates for the demo.
     *
     * Achievement is capped at $asOf: a mid-month simulation never counts
     * sales that happen after the simulated date.
     */
    public function grid(SalesGoal $goal, CarbonInterface $asOf): array
    {
        $asOf = $asOf->copy()->startOfDay();
        $year = (int) $goal->year;
        $saved = $goal->months()->get()->keyBy('month');
        $monthly = $this->monthlyAchieved((int) $goal->rep_id, $year);

        // One extra query only when "today" falls inside a month that has not
        // finished yet, so the current month reflects sales up to $asOf.
        $currentMonthCap = null;
        if ($asOf->year === $year) {
            $monthStart = Carbon::create($year, (int) $asOf->month, 1)->startOfDay();
            if ($asOf->lt($monthStart->copy()->endOfMonth())) {
                $currentMonthCap = $this->achievedBetween(
                    (int) $goal->rep_id,
                    $monthStart,
                    $asOf->copy()->endOfDay()
                );
            }
        }

        $cells = [];
        $achievedTotal = 0;
        $allocated = 0;
        $monthsLeft = 0;   // current month + future months

        for ($m = 1; $m <= 12; $m++) {
            $start = Carbon::create($year, $m, 1)->startOfDay();
            $end = $start->copy()->endOfMonth();

            $row = $saved->get($m);
            $target = (int) ($row?->target_amount ?? 0);

            $phase = $asOf->lt($start) ? 'future' : ($asOf->gt($end) ? 'past' : 'current');

            if ($phase === 'current' && $currentMonthCap !== null) {
                $achieved = $currentMonthCap;
            } elseif ($phase === 'future') {
                $achieved = 0;
            } else {
                $achieved = $monthly[$m] ?? 0;
            }

            if ($phase !== 'past') {
                $monthsLeft++;
            }

            $cell = TargetMath::cell($m, $target, $achieved, $phase);
            $cell['fixed'] = (bool) ($row?->is_fixed ?? false);
            $cell['daysLeft'] = $phase === 'current' ? $end->day - $asOf->day : null;
            $cells[] = $cell;

            $achievedTotal += $achieved;
            $allocated += $target;
        }

        $annual = (int) $goal->target_amount;
        $remainingAnnual = max($annual - $achievedTotal, 0);
        $baseline = (int) $goal->baseline_amount;

        return [
            'cells' => $cells,
            'annualTarget' => $annual,
            'achieved' => $achievedTotal,
            'remainingAnnual' => $remainingAnnual,
            'monthsLeft' => $monthsLeft,
            // What the rep must average from now on to still hit the annual goal.
            'requiredPerMonth' => $monthsLeft > 0 ? (int) ceil($remainingAnnual / $monthsLeft) : null,
            'allocated' => $allocated,
            'diff' => $allocated - $annual,    // + means months add up to more than the goal
            'baseline' => $baseline,
            'growthPct' => $baseline > 0 ? (int) round(($annual / $baseline - 1) * 100) : null,
        ];
    }
}
