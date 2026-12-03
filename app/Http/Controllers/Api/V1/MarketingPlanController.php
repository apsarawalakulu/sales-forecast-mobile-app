<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\MarketingPlanRequest;
use App\Http\Requests\ReviewMarketingPlanRequest;
use App\Http\Resources\MarketingPlanResource;
use App\Http\Resources\MarketingPlanSummaryResource;
use App\Models\MarketingPlan;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

class MarketingPlanController extends Controller
{
    /**
     * Paginated plan browser with optional full-text-ish search and status
     * filter. Query: search, status, per_page (max 100).
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('viewAny', MarketingPlan::class);

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(MarketingPlan::APPROVAL_STATUSES)],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = MarketingPlan::query();

        if (! empty($filters['search'])) {
            $term = '%'.$filters['search'].'%';

            $query->where(function ($q) use ($term) {
                $q->where('business_name', 'like', $term)
                    ->orWhere('entrepreneur_name', 'like', $term)
                    ->orWhere('address_division', 'like', $term)
                    ->orWhere('main_product_service_summary', 'like', $term)
                    ->orWhere('registered_number', 'like', $term);
            });
        }

        if (! empty($filters['status'])) {
            $query->where('approval_status', $filters['status']);
        }

        $plans = $query->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->paginate((int) ($filters['per_page'] ?? 20))
            ->withQueryString();

        return MarketingPlanSummaryResource::collection($plans);
    }

    /**
     * Empty document for starting a new wizard. Mirrors the defaults the web
     * form pre-fills so both clients behave the same on "create".
     */
    public function template(): JsonResponse
    {
        $this->authorize('create', MarketingPlan::class);

        return response()->json(['data' => $this->blankPlan()]);
    }

    public function show(MarketingPlan $plan): MarketingPlanResource
    {
        $this->authorize('view', $plan);

        return new MarketingPlanResource($plan);
    }

    public function store(MarketingPlanRequest $request): JsonResponse
    {
        $this->authorize('create', MarketingPlan::class);

        $data = $request->planData();
        $data['approval_status'] = $data['approval_status'] ?? 'draft';

        $plan = MarketingPlan::create($data);

        return (new MarketingPlanResource($plan))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Full PUT or step-by-step PATCH. `MarketingPlanRequest` uses `sometimes`
     * rules, so only the keys present in the body are validated and written.
     */
    public function update(MarketingPlanRequest $request, MarketingPlan $plan): MarketingPlanResource
    {
        $this->authorize('update', $plan);

        $plan->update($request->planData());

        return new MarketingPlanResource($plan->refresh());
    }

    /**
     * EDO recommendation / approval action.
     */
    public function review(ReviewMarketingPlanRequest $request, MarketingPlan $plan): MarketingPlanResource
    {
        $this->authorize('review', $plan);

        $data = $request->validated();
        $status = $data['approval_status'];

        $plan->approval_status = $status;

        if (array_key_exists('recommendation_notes', $data)) {
            $plan->recommendation_notes = $data['recommendation_notes'];
        }

        if (array_key_exists('recommended_by', $data)) {
            $plan->recommended_by = $data['recommended_by'];
        } elseif ($status !== 'rejected') {
            $plan->recommended_by = $plan->recommended_by ?: $request->user()->name;
        }

        if ($status === 'approved') {
            $plan->approved_at = isset($data['approved_at'])
                ? Carbon::parse($data['approved_at'])
                : ($plan->approved_at ?? Carbon::now());
        } elseif ($status === 'rejected') {
            $plan->approved_at = null;
        } elseif (array_key_exists('approved_at', $data)) {
            $plan->approved_at = $data['approved_at'] ? Carbon::parse($data['approved_at']) : null;
        }

        $plan->save();

        return new MarketingPlanResource($plan->refresh());
    }

    public function destroy(MarketingPlan $plan): Response
    {
        $this->authorize('delete', $plan);

        $plan->delete();

        return response()->noContent();
    }

    /**
     * @return array<string, mixed>
     */
    private function blankPlan(): array
    {
        return [
            'entrepreneur_name' => '',
            'divisional_secretariat' => '',
            'telephone' => '',
            'email' => '',
            'business_name' => '',
            'registered_number' => '',
            'main_product' => '',
            'plan_period_start' => null,
            'plan_period_end' => null,

            'purpose_executive_summary' => '',
            'main_products_services' => '',
            'future_products_services' => '',

            'market_areas_current' => '',
            'market_areas_future' => '',
            'target_customer_profiles' => [
                ['product_service' => '', 'targeted_area' => '', 'goals_customers' => ''],
            ],

            'competitors' => [
                ['name' => '', 'active_area' => '', 'key_strengths' => '', 'weaknesses_opportunities' => ''],
            ],
            'supply_capacities' => [
                ['product_service' => '', 'demand_nature' => 'Medium', 'monthly_capacity' => '', 'annual_capacity' => ''],
            ],

            'competitive_7ps' => MarketingPlan::default7Ps(),

            'swot_strengths' => '',
            'swot_weaknesses' => '',
            'swot_opportunities' => '',
            'swot_threats' => '',
            'swot_strengths_list' => [],
            'swot_weaknesses_list' => [],
            'swot_opportunities_list' => [],
            'swot_threats_list' => [],

            'strategies_4ps' => [
                ['product' => '', 'price' => '', 'place' => '', 'promotion' => ''],
            ],

            'marketing_expense_budget' => MarketingPlan::defaultExpenseBudget(),
            'sales_forecast_monthly' => MarketingPlan::defaultMonthlyForecast(),
            'sales_forecast_longterm' => MarketingPlan::defaultLongtermForecast(),

            'action_plans' => [
                ['task' => '', 'responsible_person' => '', 'time_frame' => '', 'status' => 'Pending'],
            ],

            'approval_status' => 'draft',
            'recommended_by' => null,
            'recommendation_notes' => null,
            'approved_at' => null,
        ];
    }
}
