<?php

namespace App\Http\Requests;

use App\Models\MarketingPlan;
use Carbon\Carbon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validates the whole marketing-plan document, or any subset of it.
 *
 * Used by both POST (create) and PATCH (step-by-step draft save). Because
 * Laravel only validates keys that are present, a PATCH body containing a
 * single wizard step updates only that step.
 */
class MarketingPlanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isOfficer() ?? false;
    }

    /**
     * Accept the mobile-friendly API aliases as well as the canonical column
     * names. The canonical key wins when both are present.
     */
    protected function prepareForValidation(): void
    {
        $aliases = [
            'divisional_secretariat' => 'address_division',
            'main_product' => 'main_product_service_summary',
            'plan_period_start' => 'plan_period_from',
            'plan_period_end' => 'plan_period_to',
        ];

        $mapped = [];

        foreach ($aliases as $alias => $canonical) {
            if ($this->has($alias) && ! $this->has($canonical)) {
                $mapped[$canonical] = $this->input($alias);
            }
        }

        if ($mapped !== []) {
            $this->merge($mapped);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $strings = [
            'entrepreneur_name' => 255,
            'address_division' => 255,
            'business_name' => 255,
            'registered_number' => 100,
            'main_product_service_summary' => 255,
            'purpose_executive_summary' => null,
            'main_products_services' => null,
            'future_products_services' => null,
            'market_areas_current' => null,
            'market_areas_future' => null,
            'swot_strengths' => null,
            'swot_weaknesses' => null,
            'swot_opportunities' => null,
            'swot_threats' => null,
            'recommended_by' => 255,
            'recommendation_notes' => null,
        ];

        $rules = [];

        foreach ($strings as $field => $max) {
            $rules[$field] = $max === null
                ? ['sometimes', 'nullable', 'string']
                : ['sometimes', 'nullable', 'string', 'max:'.$max];
        }

        $rules['telephone'] = ['sometimes', 'nullable', 'string', 'max:50'];
        $rules['email'] = ['sometimes', 'nullable', 'email', 'max:255'];
        $rules['plan_period_from'] = ['sometimes', 'nullable', 'date'];

        // A PATCH may send only the end date, so compare against the stored
        // start date when the request does not include one.
        $existingStart = null;
        $existingPlan = $this->route('plan') ?? $this->route('marketing_plan');

        if ($existingPlan instanceof MarketingPlan) {
            $existingStart = $existingPlan->plan_period_from?->toDateString();
        }

        $rules['plan_period_to'] = [
            'sometimes', 'nullable', 'date',
            function (string $attribute, mixed $value, \Closure $fail) use ($existingStart) {
                $start = $this->input('plan_period_from', $existingStart);

                if (! $start) {
                    return;
                }

                try {
                    $startDate = Carbon::parse($start);
                    $endDate = Carbon::parse($value);
                } catch (\Throwable) {
                    return; // the `date` rule already reports unparsable values
                }

                if ($endDate->lt($startDate)) {
                    $fail('The plan period end must be a date after or equal to the plan period start.');
                }
            },
        ];

        $rules['approval_status'] = ['sometimes', 'nullable', Rule::in(MarketingPlan::APPROVAL_STATUSES)];
        $rules['approved_at'] = ['sometimes', 'nullable', 'date'];

        // SWOT bullet lists: the controller joins them into the text columns.
        foreach (['strengths', 'weaknesses', 'opportunities', 'threats'] as $cat) {
            $rules['swot_'.$cat.'_list'] = ['sometimes', 'nullable', 'array'];
            $rules['swot_'.$cat.'_list.*'] = ['nullable', 'string', 'max:1000'];
        }

        $arrays = [
            'target_customer_profiles',
            'competitors',
            'supply_capacities',
            'competitive_7ps',
            'strategies_4ps',
            'marketing_expense_budget',
            'sales_forecast_monthly',
            'sales_forecast_longterm',
            'action_plans',
        ];

        foreach ($arrays as $array) {
            $rules[$array] = ['sometimes', 'nullable', 'array'];
        }

        $rules += [
            'target_customer_profiles.*.product_service' => ['nullable', 'string', 'max:255'],
            'target_customer_profiles.*.targeted_area' => ['nullable', 'string', 'max:255'],
            'target_customer_profiles.*.goals_customers' => ['nullable', 'string', 'max:1000'],

            'competitors.*.name' => ['nullable', 'string', 'max:255'],
            'competitors.*.active_area' => ['nullable', 'string', 'max:255'],
            'competitors.*.key_strengths' => ['nullable', 'string', 'max:1000'],
            'competitors.*.weaknesses_opportunities' => ['nullable', 'string', 'max:1000'],

            'supply_capacities.*.product_service' => ['nullable', 'string', 'max:255'],
            'supply_capacities.*.demand_nature' => ['nullable', 'string', 'max:100'],
            // Free text such as "3,500 packs" or "42,000 packs / Rs. 16,800,000".
            'supply_capacities.*.monthly_capacity' => ['nullable', 'max:100'],
            'supply_capacities.*.annual_capacity' => ['nullable', 'max:100'],

            'competitive_7ps.*.factor' => ['nullable', 'string', 'max:255'],
            'competitive_7ps.*.our_business' => ['nullable', 'string', 'max:1000'],
            'competitive_7ps.*.competitor_01' => ['nullable', 'string', 'max:1000'],
            'competitive_7ps.*.competitor_02' => ['nullable', 'string', 'max:1000'],

            'strategies_4ps.*.product' => ['nullable', 'string', 'max:1000'],
            'strategies_4ps.*.price' => ['nullable', 'string', 'max:1000'],
            'strategies_4ps.*.place' => ['nullable', 'string', 'max:1000'],
            'strategies_4ps.*.promotion' => ['nullable', 'string', 'max:1000'],

            'marketing_expense_budget.*.item' => ['nullable', 'string', 'max:255'],
            'marketing_expense_budget.*.existing_year' => ['nullable', 'numeric'],
            'marketing_expense_budget.*.proposed_year1' => ['nullable', 'numeric'],
            'marketing_expense_budget.*.proposed_year2' => ['nullable', 'numeric'],
            'marketing_expense_budget.*.proposed_year3' => ['nullable', 'numeric'],

            'sales_forecast_monthly.*.product_service' => ['nullable', 'string', 'max:255'],
            'sales_forecast_monthly.*.total' => ['nullable', 'numeric'],

            'sales_forecast_longterm.*.product_service' => ['nullable', 'string', 'max:255'],
            'sales_forecast_longterm.*.base_year' => ['nullable', 'numeric'],
            'sales_forecast_longterm.*.proposed_year1' => ['nullable', 'numeric'],
            'sales_forecast_longterm.*.proposed_year2' => ['nullable', 'numeric'],
            'sales_forecast_longterm.*.proposed_year3' => ['nullable', 'numeric'],

            'action_plans.*.task' => ['nullable', 'string', 'max:1000'],
            'action_plans.*.responsible_person' => ['nullable', 'string', 'max:255'],
            'action_plans.*.time_frame' => ['nullable', 'string', 'max:255'],
            'action_plans.*.status' => ['nullable', 'string', 'max:100'],
        ];

        for ($m = 1; $m <= 12; $m++) {
            $rules['sales_forecast_monthly.*.m'.$m] = ['nullable', 'numeric'];
        }

        return $rules;
    }

    /**
     * Only columns the model may fill, with the SWOT lists folded into text.
     *
     * @return array<string, mixed>
     */
    public function planData(): array
    {
        $data = $this->validated();

        foreach (['strengths', 'weaknesses', 'opportunities', 'threats'] as $cat) {
            $listKey = 'swot_'.$cat.'_list';

            if (array_key_exists($listKey, $data)) {
                $points = array_filter(array_map('trim', (array) $data[$listKey]));
                $data['swot_'.$cat] = implode("\n", array_map(
                    fn ($p) => '• '.ltrim($p, '• '),
                    $points
                ));
            }

            unset($data[$listKey]);
        }

        $fillable = (new MarketingPlan)->getFillable();

        return array_intersect_key($data, array_flip($fillable));
    }
}
