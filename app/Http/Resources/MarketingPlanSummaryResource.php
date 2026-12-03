<?php

namespace App\Http\Resources;

use App\Models\MarketingPlan;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Lightweight list row for the mobile plan browser.
 *
 * The four alias fields map to existing database columns:
 *   divisional_secretariat -> address_division
 *   main_product           -> main_product_service_summary
 *   plan_period_start      -> plan_period_from
 *   plan_period_end        -> plan_period_to
 *
 * @mixin MarketingPlan
 */
class MarketingPlanSummaryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'business_name' => $this->business_name,
            'entrepreneur_name' => $this->entrepreneur_name,
            'divisional_secretariat' => $this->address_division,
            'main_product' => $this->main_product_service_summary,
            'plan_period_start' => $this->plan_period_from?->toDateString(),
            'plan_period_end' => $this->plan_period_to?->toDateString(),
            'approval_status' => $this->approval_status,
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
