<?php

namespace App\Http\Resources;

use App\Models\CompanyGoal;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin CompanyGoal */
class CompanyGoalResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $hasAchieved = array_key_exists('achieved', $this->resource->getAttributes());

        return [
            'id' => $this->id,
            'marketing_plan_id' => $this->marketing_plan_id,
            'title' => $this->title,
            'year' => (int) $this->year,
            'total_annual_target' => (int) $this->total_annual_target,
            'products' => $this->products ?? [],
            'assigned_rep_ids' => $this->assigned_rep_ids ?? [],
            'achieved' => $this->when($hasAchieved, fn () => (int) $this->achieved),
            'progress_pct' => $this->when($hasAchieved, fn () => $this->progressPct()),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }

    private function progressPct(): int
    {
        $target = (int) $this->total_annual_target;
        $achieved = (int) $this->achieved;

        if ($target > 0) {
            return min(100, (int) floor($achieved * 100 / $target));
        }

        return $achieved > 0 ? 100 : 0;
    }
}
