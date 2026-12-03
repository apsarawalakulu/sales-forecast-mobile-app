export type Role = 'officer' | 'company' | 'rep';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  role_label: string;
  organization_name: string | null;
  is_officer: boolean;
  is_company: boolean;
  is_rep: boolean;
  rep?: { id: number; name: string } | null;
  created_at: string | null;
}

export interface LoginInput {
  email: string;
  password: string;
  device_name: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  organization_name?: string;
  password: string;
  password_confirmation: string;
  device_name: string;
}

export interface LoginResponse {
  token: string;
  token_type: string;
  expires_in: number | null;
  user: AuthUser;
}

export interface ResetPasswordInput {
  email: string;
  code: string;
  password: string;
  password_confirmation: string;
}

export interface MessageResponse {
  message: string;
}

export interface Device {
  id: number;
  name: string;
  abilities: string[];
  last_used_at: string | null;
  created_at: string | null;
  is_current: boolean;
}

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
}

export interface Paginated<T> {
  data: T[];
  meta: PaginationMeta;
}

export type ApprovalStatus = 'draft' | 'submitted' | 'recommended' | 'approved' | 'rejected';

export interface PlanSummary {
  id: number;
  business_name: string | null;
  entrepreneur_name: string | null;
  divisional_secretariat: string | null;
  main_product: string | null;
  plan_period_start: string | null;
  plan_period_end: string | null;
  approval_status: ApprovalStatus;
  updated_at: string | null;
}

export interface TargetCustomerProfile {
  product_service?: string | null;
  targeted_area?: string | null;
  goals_customers?: string | null;
}

export interface Competitor {
  name?: string | null;
  active_area?: string | null;
  key_strengths?: string | null;
  weaknesses_opportunities?: string | null;
}

export interface SupplyCapacity {
  product_service?: string | null;
  demand_nature?: string | null;
  monthly_capacity?: string | null;
  annual_capacity?: string | null;
}

export interface SevenPFactor {
  factor?: string | null;
  our_business?: string | null;
  competitor_01?: string | null;
  competitor_02?: string | null;
}

export interface Strategies4P {
  product?: string | null;
  price?: string | null;
  place?: string | null;
  promotion?: string | null;
}

export interface ExpenseBudgetRow {
  item?: string | null;
  existing_year?: number | null;
  proposed_year1?: number | null;
  proposed_year2?: number | null;
  proposed_year3?: number | null;
}

export interface MonthlyForecastRow {
  product_service?: string | null;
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
  total?: number | null;
}

export interface LongtermForecastRow {
  product_service?: string | null;
  base_year?: number | null;
  proposed_year1?: number | null;
  proposed_year2?: number | null;
  proposed_year3?: number | null;
}

export interface ActionPlanRow {
  task?: string | null;
  responsible_person?: string | null;
  time_frame?: string | null;
  status?: string | null;
}

export interface PlanDocument {
  id: number;
  entrepreneur_name: string | null;
  address_division: string | null;
  divisional_secretariat: string | null;
  telephone: string | null;
  email: string | null;
  business_name: string | null;
  registered_number: string | null;
  main_product_service_summary: string | null;
  main_product: string | null;
  plan_period_from: string | null;
  plan_period_start: string | null;
  plan_period_to: string | null;
  plan_period_end: string | null;
  purpose_executive_summary: string | null;
  main_products_services: string | null;
  future_products_services: string | null;
  market_areas_current: string | null;
  market_areas_future: string | null;
  target_customer_profiles: TargetCustomerProfile[];
  competitors: Competitor[];
  supply_capacities: SupplyCapacity[];
  competitive_7ps: SevenPFactor[];
  swot_strengths: string | null;
  swot_weaknesses: string | null;
  swot_opportunities: string | null;
  swot_threats: string | null;
  swot_strengths_list: string[];
  swot_weaknesses_list: string[];
  swot_opportunities_list: string[];
  swot_threats_list: string[];
  strategies_4ps: Strategies4P[];
  marketing_expense_budget: ExpenseBudgetRow[];
  sales_forecast_monthly: MonthlyForecastRow[];
  sales_forecast_longterm: LongtermForecastRow[];
  action_plans: ActionPlanRow[];
  approval_status: ApprovalStatus;
  recommended_by: string | null;
  recommendation_notes: string | null;
  approved_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export type PlanTemplate = Omit<PlanDocument, 'id' | 'created_at' | 'updated_at'>;

export type PlanPatch = Record<string, unknown>;

export interface Rep {
  id: number;
  name: string;
  user_id: number | null;
  user?: { id: number; name: string; email: string } | null;
  created_at: string | null;
}

export interface GoalMonth {
  month: number;
  target_amount: number;
  is_fixed: boolean;
}

export interface SalesGoal {
  id: number;
  rep_id: number;
  rep?: Rep;
  title: string;
  year: number;
  baseline_amount: number;
  target_amount: number;
  achieved?: number;
  progress_pct?: number;
  months?: GoalMonth[];
  created_at: string | null;
  updated_at: string | null;
}

export interface CompanyGoalProduct {
  name: string;
  annual_target: number;
  months?: Record<string, number> | number[];
}

export interface CompanyGoal {
  id: number;
  marketing_plan_id: number | null;
  title: string;
  year: number;
  total_annual_target: number;
  products: CompanyGoalProduct[];
  assigned_rep_ids: number[];
  achieved?: number;
  progress_pct?: number;
  created_at: string | null;
  updated_at: string | null;
}

export interface GoalList {
  company_goals: CompanyGoal[];
  goals: SalesGoal[];
}

export type MonthPhase = 'past' | 'current' | 'future';

export interface GridCell {
  month: number;
  name: string;
  target: number;
  achieved: number;
  remaining: number;
  over: number;
  pct: number;
  phase: MonthPhase;
  label: string;
  fixed: boolean;
  daysLeft: number | null;
}

export interface GridSummary {
  annualTarget: number;
  achieved: number;
  remainingAnnual: number;
  monthsLeft: number;
  requiredPerMonth: number | null;
  allocated: number;
  diff: number;
  baseline: number;
  growthPct: number | null;
}

export interface GoalGrid {
  goal: SalesGoal;
  as_of: string;
  summary: GridSummary;
  cells: GridCell[];
}

export interface CreateGoalInput {
  rep_id: number;
  title: string;
  year: number;
  baseline_amount?: number;
  target_amount: number;
}

export interface CreateCompanyGoalInput {
  company_title: string;
  year: number;
  rep_ids: number[];
  marketing_plan_id?: number | null;
  products: {
    name: string;
    annual_target: number;
    months?: Record<string, number>;
  }[];
}

export interface UpdateGoalMonthsInput {
  targets: Record<number, number>;
  fixed: Record<number, boolean>;
  as_of?: string;
}

export interface Sale {
  id: number;
  rep_id: number;
  rep?: Rep;
  amount: number;
  sold_at: string | null;
  note: string | null;
  product: string | null;
  created_at: string | null;
}

export interface CreateSaleInput {
  amount: number;
  sold_at?: string;
  note?: string;
  product?: string;
}

export type ApiFieldErrors = Record<string, string[]>;
