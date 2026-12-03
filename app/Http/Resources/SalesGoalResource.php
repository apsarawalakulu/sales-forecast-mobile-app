<?php

namespace App\Http\Resources;

use App\Models\SalesGoal;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin SalesGoal */
class SalesGoalResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $hasAchieved = array_key_exists('achieved', $this->resource->getAttributes());

        return [
            'id' => $this->id,
            'rep_id' => $this->rep_id,
            'rep' => RepResource::make($this->whenLoaded('rep')),
            'title' => $this->title,
            'year' => (int) $this->year,
            'baseline_amount' => (int) $this->baseline_amount,
            'target_amount' => (int) $this->target_amount,
            'achieved' => $this->when($hasAchieved, fn () => (int) $this->achieved),
            'progress_pct' => $this->when($hasAchieved, fn () => $this->progressPct()),
            'months' => GoalMonthResource::collection($this->whenLoaded('months')),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }

    private function progressPct(): int
    {
        $target = (int) $this->target_amount;
        $achieved = (int) $this->achieved;

        if ($target > 0) {
            return min(100, (int) floor($achieved * 100 / $target));
        }

        return $achieved > 0 ? 100 : 0;
    }
}
