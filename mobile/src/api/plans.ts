import { apiRequest, buildQuery } from '@/api/client';
import type {
  ApprovalStatus,
  Paginated,
  PlanDocument,
  PlanPatch,
  PlanSummary,
  PlanTemplate,
} from '@/api/types';

export interface PlanListParams {
  search?: string;
  status?: ApprovalStatus;
  per_page?: number;
}

export function apiListPlans(params: PlanListParams, page = 1): Promise<Paginated<PlanSummary>> {
  return apiRequest<Paginated<PlanSummary>>(
    `/marketing-plans${buildQuery({ ...params, page })}`,
  );
}

export async function apiPlanTemplate(): Promise<PlanTemplate> {
  const response = await apiRequest<{ data: PlanTemplate }>('/marketing-plans/template');
  return response.data;
}

export async function apiGetPlan(planId: number): Promise<PlanDocument> {
  const response = await apiRequest<{ data: PlanDocument }>(`/marketing-plans/${planId}`);
  return response.data;
}

export async function apiCreatePlan(patch: PlanPatch): Promise<PlanDocument> {
  const response = await apiRequest<{ data: PlanDocument }>('/marketing-plans', {
    method: 'POST',
    body: patch,
  });

  return response.data;
}

export async function apiUpdatePlan(planId: number, patch: PlanPatch): Promise<PlanDocument> {
  const response = await apiRequest<{ data: PlanDocument }>(`/marketing-plans/${planId}`, {
    method: 'PATCH',
    body: patch,
  });

  return response.data;
}

export async function apiReviewPlan(
  planId: number,
  input: { approval_status: 'recommended' | 'approved' | 'rejected'; recommendation_notes?: string },
): Promise<PlanDocument> {
  const response = await apiRequest<{ data: PlanDocument }>(
    `/marketing-plans/${planId}/review`,
    { method: 'POST', body: input },
  );

  return response.data;
}

export function apiDeletePlan(planId: number): Promise<void> {
  return apiRequest<void>(`/marketing-plans/${planId}`, { method: 'DELETE' });
}
