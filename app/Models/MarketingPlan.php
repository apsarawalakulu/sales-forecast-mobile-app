<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class MarketingPlan extends Model
{
    use HasFactory, SoftDeletes;

    /**
     * Explicit allow-list: the previous `$guarded = []` combined with
     * $request->except(...) let a client write any column, including `id`.
     *
     * @var list<string>
     */
    protected $fillable = [
        'entrepreneur_name',
        'address_division',
        'telephone',
        'email',
        'business_name',
        'registered_number',
        'main_product_service_summary',
        'plan_period_from',
        'plan_period_to',
        'purpose_executive_summary',
        'main_products_services',
        'future_products_services',
        'market_areas_current',
        'market_areas_future',
        'target_customer_profiles',
        'competitors',
        'supply_capacities',
        'competitive_7ps',
        'swot_strengths',
        'swot_weaknesses',
        'swot_opportunities',
        'swot_threats',
        'strategies_4ps',
        'marketing_expense_budget',
        'sales_forecast_monthly',
        'sales_forecast_longterm',
        'action_plans',
        'approval_status',
        'recommended_by',
        'recommendation_notes',
        'approved_at',
    ];

    protected $casts = [
        'plan_period_from' => 'date',
        'plan_period_to' => 'date',
        'approved_at' => 'datetime',
        'target_customer_profiles' => 'array',
        'competitors' => 'array',
        'supply_capacities' => 'array',
        'competitive_7ps' => 'array',
        'strategies_4ps' => 'array',
        'marketing_expense_budget' => 'array',
        'sales_forecast_monthly' => 'array',
        'sales_forecast_longterm' => 'array',
        'action_plans' => 'array',
    ];

    /** Statuses an EDO recommendation can move through. */
    public const APPROVAL_STATUSES = ['draft', 'submitted', 'recommended', 'approved', 'rejected'];

    public static function default7Ps(): array
    {
        return [
            ['factor' => '1. Product', 'our_business' => '', 'competitor_01' => '', 'competitor_02' => ''],
            ['factor' => '2. Price', 'our_business' => '', 'competitor_01' => '', 'competitor_02' => ''],
            ['factor' => '3. Place / Delivery (Place)', 'our_business' => '', 'competitor_01' => '', 'competitor_02' => ''],
            ['factor' => '4. Promotion', 'our_business' => '', 'competitor_01' => '', 'competitor_02' => ''],
            ['factor' => '5. People', 'our_business' => '', 'competitor_01' => '', 'competitor_02' => ''],
            ['factor' => '6. Physical Evidence', 'our_business' => '', 'competitor_01' => '', 'competitor_02' => ''],
            ['factor' => '7. Process', 'our_business' => '', 'competitor_01' => '', 'competitor_02' => ''],
        ];
    }

    public static function defaultExpenseBudget(): array
    {
        return [
            ['item' => 'Digital Marketing (Social Media Ads)', 'existing_year' => 0, 'proposed_year1' => 0, 'proposed_year2' => 0, 'proposed_year3' => 0],
            ['item' => 'Liquid and advertising materials (Flyers/Banners)', 'existing_year' => 0, 'proposed_year1' => 0, 'proposed_year2' => 0, 'proposed_year3' => 0],
            ['item' => 'Growth Commissions and discounts', 'existing_year' => 0, 'proposed_year1' => 0, 'proposed_year2' => 0, 'proposed_year3' => 0],
            ['item' => 'Packaging and label costs', 'existing_year' => 0, 'proposed_year1' => 0, 'proposed_year2' => 0, 'proposed_year3' => 0],
            ['item' => 'Delivery and travel expenses', 'existing_year' => 0, 'proposed_year1' => 0, 'proposed_year2' => 0, 'proposed_year3' => 0],
        ];
    }

    public static function defaultMonthlyForecast(): array
    {
        return [
            ['product_service' => 'Production A', 'm1' => 0, 'm2' => 0, 'm3' => 0, 'm4' => 0, 'm5' => 0, 'm6' => 0, 'm7' => 0, 'm8' => 0, 'm9' => 0, 'm10' => 0, 'm11' => 0, 'm12' => 0, 'total' => 0],
            ['product_service' => 'Production B', 'm1' => 0, 'm2' => 0, 'm3' => 0, 'm4' => 0, 'm5' => 0, 'm6' => 0, 'm7' => 0, 'm8' => 0, 'm9' => 0, 'm10' => 0, 'm11' => 0, 'm12' => 0, 'total' => 0],
        ];
    }

    public static function defaultLongtermForecast(): array
    {
        return [
            ['product_service' => 'Production 01', 'base_year' => 0, 'proposed_year1' => 0, 'proposed_year2' => 0, 'proposed_year3' => 0],
            ['product_service' => 'Production 02', 'base_year' => 0, 'proposed_year1' => 0, 'proposed_year2' => 0, 'proposed_year3' => 0],
        ];
    }
}
