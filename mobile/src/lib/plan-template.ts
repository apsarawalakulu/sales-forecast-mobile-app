import type { PlanTemplate } from '@/api/types';

const DEFAULT_7PS = [
  '1. Product',
  '2. Price',
  '3. Place / Delivery (Place)',
  '4. Promotion',
  '5. People',
  '6. Physical Evidence',
  '7. Process',
];

const DEFAULT_BUDGET_ITEMS = [
  'Digital Marketing (Social Media Ads)',
  'Liquid and advertising materials (Flyers/Banners)',
  'Growth Commissions and discounts',
  'Packaging and label costs',
  'Delivery and travel expenses',
];

/**
 * Offline copy of GET /api/v1/marketing-plans/template.
 * Used to pad a freshly created (empty) plan so the mobile wizard always has
 * the seven 7Ps rows and the standard budget lines, even when the device is
 * offline or the account cannot call the officer-only template endpoint.
 */
export function blankPlanTemplate(): PlanTemplate {
  return {
    entrepreneur_name: '',
    address_division: '',
    divisional_secretariat: '',
    telephone: '',
    email: '',
    business_name: '',
    registered_number: '',
    main_product_service_summary: '',
    main_product: '',
    plan_period_from: null,
    plan_period_start: null,
    plan_period_to: null,
    plan_period_end: null,

    purpose_executive_summary: '',
    main_products_services: '',
    future_products_services: '',
    market_areas_current: '',
    market_areas_future: '',
    target_customer_profiles: [
      { product_service: '', targeted_area: '', goals_customers: '' },
    ],
    competitors: [
      { name: '', active_area: '', key_strengths: '', weaknesses_opportunities: '' },
    ],
    supply_capacities: [
      {
        product_service: '',
        demand_nature: 'Medium',
        monthly_capacity: '',
        annual_capacity: '',
      },
    ],
    competitive_7ps: DEFAULT_7PS.map((factor) => ({
      factor,
      our_business: '',
      competitor_01: '',
      competitor_02: '',
    })),
    swot_strengths: '',
    swot_weaknesses: '',
    swot_opportunities: '',
    swot_threats: '',
    swot_strengths_list: [],
    swot_weaknesses_list: [],
    swot_opportunities_list: [],
    swot_threats_list: [],
    strategies_4ps: [{ product: '', price: '', place: '', promotion: '' }],
    marketing_expense_budget: DEFAULT_BUDGET_ITEMS.map((item) => ({
      item,
      existing_year: 0,
      proposed_year1: 0,
      proposed_year2: 0,
      proposed_year3: 0,
    })),
    sales_forecast_monthly: [
      {
        product_service: 'Production A',
        m1: 0,
        m2: 0,
        m3: 0,
        m4: 0,
        m5: 0,
        m6: 0,
        m7: 0,
        m8: 0,
        m9: 0,
        m10: 0,
        m11: 0,
        m12: 0,
        total: 0,
      },
      {
        product_service: 'Production B',
        m1: 0,
        m2: 0,
        m3: 0,
        m4: 0,
        m5: 0,
        m6: 0,
        m7: 0,
        m8: 0,
        m9: 0,
        m10: 0,
        m11: 0,
        m12: 0,
        total: 0,
      },
    ],
    sales_forecast_longterm: [
      {
        product_service: 'Production 01',
        base_year: 0,
        proposed_year1: 0,
        proposed_year2: 0,
        proposed_year3: 0,
      },
      {
        product_service: 'Production 02',
        base_year: 0,
        proposed_year1: 0,
        proposed_year2: 0,
        proposed_year3: 0,
      },
    ],
    action_plans: [
      { task: '', responsible_person: '', time_frame: '', status: 'Pending' },
    ],
    approval_status: 'draft',
    recommended_by: null,
    recommendation_notes: null,
    approved_at: null,
  };
}
