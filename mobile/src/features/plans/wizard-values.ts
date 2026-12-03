import type { PlanDocument, PlanPatch, TargetCustomerProfile } from '@/api/types';
import { evenSplit, toInteger } from '@/lib/math';
import { blankPlanTemplate } from '@/lib/plan-template';

export type ProfileValues = {
  product_service: string;
  targeted_area: string;
  goals_customers: string;
};

export type CompetitorValues = {
  name: string;
  active_area: string;
  key_strengths: string;
  weaknesses_opportunities: string;
};

export type SupplyCapacityValues = {
  product_service: string;
  demand_nature: string;
  monthly_capacity: string;
  annual_capacity: string;
};

export type SevenPValues = {
  factor: string;
  our_business: string;
  competitor_01: string;
  competitor_02: string;
};

export type StrategyValues = {
  product: string;
  price: string;
  place: string;
  promotion: string;
};

export type BudgetValues = {
  item: string;
  existing_year: string;
  proposed_year1: string;
  proposed_year2: string;
  proposed_year3: string;
};

export type MonthlyValues = {
  product_service: string;
  m1: string;
  m2: string;
  m3: string;
  m4: string;
  m5: string;
  m6: string;
  m7: string;
  m8: string;
  m9: string;
  m10: string;
  m11: string;
  m12: string;
};

export type LongtermValues = {
  product_service: string;
  base_year: string;
  proposed_year1: string;
  proposed_year2: string;
  proposed_year3: string;
};

export type ActionValues = {
  task: string;
  responsible_person: string;
  time_frame: string;
  status: string;
};

export type WizardValues = {
  entrepreneur_name: string;
  address_division: string;
  telephone: string;
  email: string;
  business_name: string;
  registered_number: string;
  main_product_service_summary: string;
  plan_period_from: string;
  plan_period_to: string;

  purpose_executive_summary: string;
  main_products_services: string;
  future_products_services: string;
  market_areas_current: string;
  market_areas_future: string;
  target_customer_profiles: ProfileValues[];
  competitors: CompetitorValues[];
  supply_capacities: SupplyCapacityValues[];

  competitive_7ps: SevenPValues[];
  swot_strengths: string;
  swot_weaknesses: string;
  swot_opportunities: string;
  swot_threats: string;
  strategies_4ps: StrategyValues[];

  marketing_expense_budget: BudgetValues[];
  sales_forecast_monthly: MonthlyValues[];
  sales_forecast_longterm: LongtermValues[];

  action_plans: ActionValues[];
};

const MONTH_KEYS = [
  'm1',
  'm2',
  'm3',
  'm4',
  'm5',
  'm6',
  'm7',
  'm8',
  'm9',
  'm10',
  'm11',
  'm12',
] as const;

function text(value: string | null | undefined): string {
  return value ?? '';
}

function numberText(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value);
}

function monthlyValues(row: {
  m1?: number | null;
  m2?: number | null;
  m3?: number | null;
  m4?: number | null;
  m5?: number | null;
  m6?: number | null;
  m7?: number | null;
  m8?: number | null;
  m9?: number | null;
  m10?: number | null;
  m11?: number | null;
  m12?: number | null;
  m7_12?: number | null;
}): Omit<MonthlyValues, 'product_service'> {
  const explicit = MONTH_KEYS.map((key) => Number(row[key]) || 0);
  const hasExplicit = explicit.some((value) => value !== 0);

  // Older demo rows stored months 7-12 as one lump sum.
  if (!hasExplicit && row.m7_12) {
    const split = evenSplit(Number(row.m7_12) || 0, 6);
    return {
      m1: String(explicit[0]),
      m2: String(explicit[1]),
      m3: String(explicit[2]),
      m4: String(explicit[3]),
      m5: String(explicit[4]),
      m6: String(explicit[5]),
      m7: String(split[0]),
      m8: String(split[1]),
      m9: String(split[2]),
      m10: String(split[3]),
      m11: String(split[4]),
      m12: String(split[5]),
    };
  }

  return {
    m1: String(explicit[0]),
    m2: String(explicit[1]),
    m3: String(explicit[2]),
    m4: String(explicit[3]),
    m5: String(explicit[4]),
    m6: String(explicit[5]),
    m7: String(explicit[6]),
    m8: String(explicit[7]),
    m9: String(explicit[8]),
    m10: String(explicit[9]),
    m11: String(explicit[10]),
    m12: String(explicit[11]),
  };
}

function profileValues(profile: TargetCustomerProfile): ProfileValues {
  return {
    product_service: text(profile.product_service),
    targeted_area: text(profile.targeted_area),
    goals_customers: text(profile.goals_customers),
  };
}

export function toWizardValues(plan: PlanDocument): WizardValues {
  const template = blankPlanTemplate();

  const sevenPsSource =
    plan.competitive_7ps.length > 0 ? plan.competitive_7ps : template.competitive_7ps;

  const sevenPs: SevenPValues[] = Array.from({ length: 7 }, (_, index) => {
    const row = sevenPsSource[index] ?? template.competitive_7ps[index];

    return {
      factor: text(row?.factor) || `${index + 1}.`,
      our_business: text(row?.our_business),
      competitor_01: text(row?.competitor_01),
      competitor_02: text(row?.competitor_02),
    };
  });

  const profiles =
    plan.target_customer_profiles.length > 0
      ? plan.target_customer_profiles
      : template.target_customer_profiles;

  const competitors =
    plan.competitors.length > 0 ? plan.competitors : template.competitors;

  const supplyCapacities =
    plan.supply_capacities.length > 0
      ? plan.supply_capacities
      : template.supply_capacities;

  const strategies =
    plan.strategies_4ps.length > 0 ? plan.strategies_4ps : template.strategies_4ps;

  const budgets =
    plan.marketing_expense_budget.length > 0
      ? plan.marketing_expense_budget
      : template.marketing_expense_budget;

  const monthlyForecasts =
    plan.sales_forecast_monthly.length > 0
      ? plan.sales_forecast_monthly
      : template.sales_forecast_monthly;

  const longtermForecasts =
    plan.sales_forecast_longterm.length > 0
      ? plan.sales_forecast_longterm
      : template.sales_forecast_longterm;

  const actions =
    plan.action_plans.length > 0 ? plan.action_plans : template.action_plans;

  return {
    entrepreneur_name: text(plan.entrepreneur_name),
    address_division: text(plan.address_division ?? plan.divisional_secretariat),
    telephone: text(plan.telephone),
    email: text(plan.email),
    business_name: text(plan.business_name),
    registered_number: text(plan.registered_number),
    main_product_service_summary: text(
      plan.main_product_service_summary ?? plan.main_product,
    ),
    plan_period_from: text(plan.plan_period_from ?? plan.plan_period_start),
    plan_period_to: text(plan.plan_period_to ?? plan.plan_period_end),

    purpose_executive_summary: text(plan.purpose_executive_summary),
    main_products_services: text(plan.main_products_services),
    future_products_services: text(plan.future_products_services),
    market_areas_current: text(plan.market_areas_current),
    market_areas_future: text(plan.market_areas_future),
    target_customer_profiles: profiles.map(profileValues),
    competitors: competitors.map((row) => ({
      name: text(row.name),
      active_area: text(row.active_area),
      key_strengths: text(row.key_strengths),
      weaknesses_opportunities: text(row.weaknesses_opportunities),
    })),
    supply_capacities: supplyCapacities.map((row) => ({
      product_service: text(row.product_service),
      demand_nature: text(row.demand_nature),
      monthly_capacity: text(row.monthly_capacity),
      annual_capacity: text(row.annual_capacity),
    })),

    competitive_7ps: sevenPs,
    swot_strengths: text(plan.swot_strengths),
    swot_weaknesses: text(plan.swot_weaknesses),
    swot_opportunities: text(plan.swot_opportunities),
    swot_threats: text(plan.swot_threats),
    strategies_4ps: strategies.map((row) => ({
      product: text(row.product),
      price: text(row.price),
      place: text(row.place),
      promotion: text(row.promotion),
    })),

    marketing_expense_budget: budgets.map((row) => ({
      item: text(row.item),
      existing_year: numberText(row.existing_year),
      proposed_year1: numberText(row.proposed_year1),
      proposed_year2: numberText(row.proposed_year2),
      proposed_year3: numberText(row.proposed_year3),
    })),
    sales_forecast_monthly: monthlyForecasts.map((row) => ({
      product_service: text(row.product_service),
      ...monthlyValues(row),
    })),
    sales_forecast_longterm: longtermForecasts.map((row) => ({
      product_service: text(row.product_service),
      base_year: numberText(row.base_year),
      proposed_year1: numberText(row.proposed_year1),
      proposed_year2: numberText(row.proposed_year2),
      proposed_year3: numberText(row.proposed_year3),
    })),

    action_plans: actions.map((row) => ({
      task: text(row.task),
      responsible_person: text(row.responsible_person),
      time_frame: text(row.time_frame),
      status: text(row.status) || 'Pending',
    })),
  };
}

function monthlyTotal(values: MonthlyValues): number {
  return MONTH_KEYS.reduce((sum, key) => sum + toInteger(values[key]), 0);
}

export function headerPatch(values: WizardValues): PlanPatch {
  return {
    business_name: values.business_name.trim(),
    entrepreneur_name: values.entrepreneur_name.trim(),
    address_division: values.address_division.trim(),
    registered_number: values.registered_number.trim(),
    telephone: values.telephone.trim(),
    email: values.email.trim(),
    main_product_service_summary: values.main_product_service_summary.trim(),
    plan_period_from: values.plan_period_from || null,
    plan_period_to: values.plan_period_to || null,
  };
}

export function marketPatch(values: WizardValues): PlanPatch {
  return {
    purpose_executive_summary: values.purpose_executive_summary,
    main_products_services: values.main_products_services,
    future_products_services: values.future_products_services,
    market_areas_current: values.market_areas_current,
    market_areas_future: values.market_areas_future,
    target_customer_profiles: values.target_customer_profiles.map((row) => ({
      product_service: row.product_service,
      targeted_area: row.targeted_area,
      goals_customers: row.goals_customers,
    })),
    competitors: values.competitors.map((row) => ({
      name: row.name,
      active_area: row.active_area,
      key_strengths: row.key_strengths,
      weaknesses_opportunities: row.weaknesses_opportunities,
    })),
    supply_capacities: values.supply_capacities.map((row) => ({
      product_service: row.product_service,
      demand_nature: row.demand_nature,
      monthly_capacity: row.monthly_capacity,
      annual_capacity: row.annual_capacity,
    })),
  };
}

export function strategyPatch(values: WizardValues): PlanPatch {
  return {
    competitive_7ps: values.competitive_7ps.map((row) => ({
      factor: row.factor,
      our_business: row.our_business,
      competitor_01: row.competitor_01,
      competitor_02: row.competitor_02,
    })),
    swot_strengths: values.swot_strengths,
    swot_weaknesses: values.swot_weaknesses,
    swot_opportunities: values.swot_opportunities,
    swot_threats: values.swot_threats,
    strategies_4ps: values.strategies_4ps.map((row) => ({
      product: row.product,
      price: row.price,
      place: row.place,
      promotion: row.promotion,
    })),
  };
}

export function budgetPatch(values: WizardValues): PlanPatch {
  return {
    marketing_expense_budget: values.marketing_expense_budget.map((row) => ({
      item: row.item,
      existing_year: toInteger(row.existing_year),
      proposed_year1: toInteger(row.proposed_year1),
      proposed_year2: toInteger(row.proposed_year2),
      proposed_year3: toInteger(row.proposed_year3),
    })),
    sales_forecast_monthly: values.sales_forecast_monthly.map((row) => ({
      product_service: row.product_service,
      m1: toInteger(row.m1),
      m2: toInteger(row.m2),
      m3: toInteger(row.m3),
      m4: toInteger(row.m4),
      m5: toInteger(row.m5),
      m6: toInteger(row.m6),
      m7: toInteger(row.m7),
      m8: toInteger(row.m8),
      m9: toInteger(row.m9),
      m10: toInteger(row.m10),
      m11: toInteger(row.m11),
      m12: toInteger(row.m12),
      total: monthlyTotal(row),
    })),
    sales_forecast_longterm: values.sales_forecast_longterm.map((row) => ({
      product_service: row.product_service,
      base_year: toInteger(row.base_year),
      proposed_year1: toInteger(row.proposed_year1),
      proposed_year2: toInteger(row.proposed_year2),
      proposed_year3: toInteger(row.proposed_year3),
    })),
  };
}

export function actionPatch(values: WizardValues): PlanPatch {
  return {
    action_plans: values.action_plans.map((row) => ({
      task: row.task,
      responsible_person: row.responsible_person,
      time_frame: row.time_frame,
      status: row.status,
    })),
  };
}

export function buildStepPatch(step: number, values: WizardValues): PlanPatch {
  switch (step) {
    case 0:
      return headerPatch(values);
    case 1:
      return marketPatch(values);
    case 2:
      return strategyPatch(values);
    case 3:
      return budgetPatch(values);
    default:
      return actionPatch(values);
  }
}

export function budgetTotals(rows: BudgetValues[]) {
  return rows.reduce(
    (sum, row) => ({
      existing: sum.existing + toInteger(row.existing_year),
      year1: sum.year1 + toInteger(row.proposed_year1),
      year2: sum.year2 + toInteger(row.proposed_year2),
      year3: sum.year3 + toInteger(row.proposed_year3),
    }),
    { existing: 0, year1: 0, year2: 0, year3: 0 },
  );
}

export function monthlyRowTotal(row: MonthlyValues): number {
  return monthlyTotal(row);
}

export const WIZARD_STEPS = [
  { title: 'Header', hint: 'Business profile, period and contact details' },
  { title: 'Market', hint: 'Sections 1–4: summary, products, customers, competition' },
  { title: 'Strategy', hint: 'Sections 5–7: 7 Ps, SWOT and 4 Ps' },
  { title: 'Budgets', hint: 'Sections 8–9: expense budget and sales forecasts' },
  { title: 'Actions', hint: 'Section 10: action plan and monitoring' },
];
