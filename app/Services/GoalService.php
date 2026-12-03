<?php

namespace App\Services;

use App\Models\CompanyGoal;
use App\Models\SalesGoal;
use App\Support\TargetMath;
use Illuminate\Support\Facades\DB;

/**
 * Write-side goal logic shared by the Inertia web controllers and the API.
 */
class GoalService
{
    public function createSingle(array $data): SalesGoal
    {
        $data['baseline_amount'] = $data['baseline_amount'] ?? 0;

        return DB::transaction(function () use ($data) {
            $goal = SalesGoal::create($data);

            foreach (TargetMath::evenSplit((int) $goal->target_amount, 12) as $i => $amount) {
                $goal->months()->create([
                    'month' => $i + 1,
                    'target_amount' => $amount,
                    'is_fixed' => false,
                ]);
            }

            return $goal;
        });
    }

    /**
     * Create a company product-wise goal and cascade monthly shares to reps.
     *
     * @return array{company_goal: CompanyGoal, goals: array<int, SalesGoal>}
     */
    public function createCompanyCascade(array $data): array
    {
        $year = (int) $data['year'];
        $title = (string) $data['company_title'];
        $repIds = array_map('intval', $data['rep_ids'] ?? []);
        $repCount = count($repIds);
        $marketingPlanId = $data['marketing_plan_id'] ?? null;

        $totalCompanyTarget = 0.0;
        $monthlyCompanyTotals = array_fill(1, 12, 0.0);
        $processedProducts = [];

        foreach ($data['products'] ?? [] as $product) {
            $name = trim((string) ($product['name'] ?? ''));
            $annual = (float) ($product['annual_target'] ?? 0);
            $totalCompanyTarget += $annual;

            $months = [];
            for ($m = 1; $m <= 12; $m++) {
                $value = isset($product['months'][$m]) ? (float) $product['months'][$m] : 0.0;
                $months[$m] = $value;
                $monthlyCompanyTotals[$m] += $value;
            }

            $processedProducts[] = [
                'name' => $name,
                'annual_target' => $annual,
                'months' => $months,
            ];
        }

        $repMonthlyShare = [];
        if ($repCount > 0) {
            for ($m = 1; $m <= 12; $m++) {
                $repMonthlyShare[$m] = TargetMath::evenSplit(
                    (int) round($monthlyCompanyTotals[$m]),
                    $repCount
                );
            }
        }

        return DB::transaction(function () use ($repIds, $year, $title, $totalCompanyTarget, $processedProducts, $repMonthlyShare, $marketingPlanId) {
            $companyGoal = CompanyGoal::create([
                'marketing_plan_id' => $marketingPlanId,
                'title' => $title,
                'year' => $year,
                'total_annual_target' => (int) round($totalCompanyTarget),
                'products' => $processedProducts,
                'assigned_rep_ids' => $repIds,
            ]);

            $goals = [];

            foreach ($repIds as $idx => $repId) {
                $repAnnual = 0;
                $repMonths = [];

                for ($m = 1; $m <= 12; $m++) {
                    $amount = $repMonthlyShare[$m][$idx] ?? 0;
                    $repMonths[$m] = $amount;
                    $repAnnual += $amount;
                }

                $goal = SalesGoal::updateOrCreate(
                    ['rep_id' => $repId, 'year' => $year],
                    [
                        'title' => $title.' (Rep Target)',
                        'target_amount' => $repAnnual,
                        'baseline_amount' => 0,
                    ]
                );

                foreach ($repMonths as $month => $amount) {
                    $goal->months()->updateOrCreate(
                        ['month' => $month],
                        ['target_amount' => $amount, 'is_fixed' => true]
                    );
                }

                $goals[] = $goal;
            }

            return ['company_goal' => $companyGoal, 'goals' => $goals];
        });
    }

    /**
     * Apply a month-target edit, rebalancing the non-fixed months.
     *
     * @param  array<int,int>  $targets  month => target
     * @param  array<int,bool>  $fixed  month => fixed flag
     * @return array{ok: bool, targets?: array<int,int>, message: string}
     */
    public function updateMonths(SalesGoal $goal, array $targets, array $fixed): array
    {
        $result = TargetMath::rebalance((int) $goal->target_amount, $targets, $fixed);

        if (! $result['ok']) {
            return $result;
        }

        DB::transaction(function () use ($goal, $result, $fixed) {
            foreach ($result['targets'] as $month => $amount) {
                $goal->months()->updateOrCreate(
                    ['month' => $month],
                    [
                        'target_amount' => $amount,
                        'is_fixed' => ! empty($fixed[$month]),
                    ]
                );
            }
        });

        return $result;
    }
}
