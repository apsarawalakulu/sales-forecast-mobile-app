<?php

namespace App\Http\Resources;

use App\Models\MarketingPlan;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The whole marketing-plan document, including every wizard section and the
 * EDO approval metadata. The four alias keys are exposed alongside the
 * canonical column names so both the mobile wizard and the legacy web form
 * shape are usable by clients.
 *
 * @mixin MarketingPlan
 */
class MarketingPlanResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,

            // Header / basic details
            'entrepreneur_name' => $this->entrepreneur_name,
            'address_division' => $this->address_division,
            'divisional_secretariat' => $this->address_division,
            'telephone' => $this->telephone,
            'email' => $this->email,
            'business_name' => $this->business_name,
            'registered_number' => $this->registered_number,
            'main_product_service_summary' => $this->main_product_service_summary,
            'main_product' => $this->main_product_service_summary,
            'plan_period_from' => $this->plan_period_from?->toDateString(),
            'plan_period_start' => $this->plan_period_from?->toDateString(),
            'plan_period_to' => $this->plan_period_to?->toDateString(),
            'plan_period_end' => $this->plan_period_to?->toDateString(),

            // 1. Purpose & executive summary
            'purpose_executive_summary' => $this->purpose_executive_summary,

            // 2. Product / service description
            'main_products_services' => $this->main_products_services,
            'future_products_services' => $this->future_products_services,

            // 3. Target market & customers
            'market_areas_current' => $this->market_areas_current,
            'market_areas_future' => $this->market_areas_future,
            'target_customer_profiles' => $this->target_customer_profiles ?? [],

            // 4. Competitors & supply capacity
            'competitors' => $this->competitors ?? [],
            'supply_capacities' => $this->supply_capacities ?? [],

            // 5. Competitive 7 Ps
            'competitive_7ps' => $this->competitive_7ps ?? [],

            // 6. SWOT (stored as bullet text, plus parsed lists for the wizard)
            'swot_strengths' => $this->swot_strengths,
            'swot_weaknesses' => $this->swot_weaknesses,
            'swot_opportunities' => $this->swot_opportunities,
            'swot_threats' => $this->swot_threats,
            'swot_strengths_list' => $this->toLines($this->swot_strengths),
            'swot_weaknesses_list' => $this->toLines($this->swot_weaknesses),
            'swot_opportunities_list' => $this->toLines($this->swot_opportunities),
            'swot_threats_list' => $this->toLines($this->swot_threats),

            // 7. 4 Ps strategies
            'strategies_4ps' => $this->strategies_4ps ?? [],

            // 8. Expense budget
            'marketing_expense_budget' => $this->marketing_expense_budget ?? [],

            // 9. Sales forecasts
            'sales_forecast_monthly' => $this->sales_forecast_monthly ?? [],
            'sales_forecast_longterm' => $this->sales_forecast_longterm ?? [],

            // 10. Action plans & monitoring
            'action_plans' => $this->action_plans ?? [],

            // EDO approval / recommendation metadata
            'approval_status' => $this->approval_status,
            'recommended_by' => $this->recommended_by,
            'recommendation_notes' => $this->recommendation_notes,
            'approved_at' => $this->approved_at?->toIso8601String(),

            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }

    /**
     * Split the stored "• point" text back into wizard bullet lists.
     *
     * @return list<string>
     */
    private function toLines(?string $text): array
    {
        if ($text === null || trim($text) === '') {
            return [];
        }

        $lines = preg_split('/\r\n|\r|\n/', $text) ?: [];
        $out = [];

        foreach ($lines as $line) {
            $clean = trim((string) preg_replace('/^[\s•\-\x{2022}]+/u', '', $line));

            if ($clean !== '') {
                $out[] = $clean;
            }
        }

        return $out;
    }
}
