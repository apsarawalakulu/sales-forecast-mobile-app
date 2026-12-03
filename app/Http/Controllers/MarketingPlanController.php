<?php

namespace App\Http\Controllers;

use App\Http\Requests\MarketingPlanRequest;
use App\Models\MarketingPlan;
use Illuminate\Http\Request;
use Inertia\Inertia;

class MarketingPlanController extends Controller
{
    public function index()
    {
        $plans = MarketingPlan::latest()->get();
        return Inertia::render('Marketing/Index', ['plans' => $plans]);
    }

    public function create()
    {
        $plan = new MarketingPlan([
            'competitive_7ps' => MarketingPlan::default7Ps(),
            'marketing_expense_budget' => MarketingPlan::defaultExpenseBudget(),
            'sales_forecast_monthly' => MarketingPlan::defaultMonthlyForecast(),
            'sales_forecast_longterm' => MarketingPlan::defaultLongtermForecast(),
            'target_customer_profiles' => [
                ['product_service' => '', 'targeted_area' => '', 'goals_customers' => '']
            ],
            'competitors' => [
                ['name' => '', 'active_area' => '', 'key_strengths' => '', 'weaknesses_opportunities' => '']
            ],
            'supply_capacities' => [
                ['product_service' => '', 'demand_nature' => 'Medium', 'monthly_capacity' => '', 'annual_capacity' => '']
            ],
            'strategies_4ps' => [
                ['product' => '', 'price' => '', 'place' => '', 'promotion' => '']
            ],
            'action_plans' => [
                ['task' => '', 'responsible_person' => '', 'time_frame' => '', 'status' => 'Pending']
            ],
        ]);

        return Inertia::render('Marketing/Form', ['plan' => $plan, 'isEdit' => false]);
    }

    public function store(MarketingPlanRequest $request)
    {
        $plan = MarketingPlan::create($request->planData());

        return redirect()->route('marketing-plan.show', $plan)->with('status', 'SEDD Marketing Plan created successfully!');
    }

    public function show(MarketingPlan $marketing_plan)
    {
        $plan = $marketing_plan;
        return Inertia::render('Marketing/Show', ['plan' => $plan]);
    }

    public function edit(MarketingPlan $marketing_plan)
    {
        $plan = $marketing_plan;
        return Inertia::render('Marketing/Form', ['plan' => $plan, 'isEdit' => true]);
    }

    public function update(MarketingPlanRequest $request, MarketingPlan $marketing_plan)
    {
        $marketing_plan->update($request->planData());

        return redirect()->route('marketing-plan.show', $marketing_plan)->with('status', 'Marketing Plan updated successfully!');
    }

    public function destroy(MarketingPlan $marketing_plan)
    {
        $marketing_plan->delete();
        return redirect()->route('marketing-plan.index')->with('status', 'Marketing Plan deleted successfully.');
    }
}
