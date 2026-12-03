<?php

namespace App\Http\Resources;

use App\Models\GoalMonth;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin GoalMonth */
class GoalMonthResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'month' => (int) $this->month,
            'target_amount' => (int) $this->target_amount,
            'is_fixed' => (bool) $this->is_fixed,
        ];
    }
}
