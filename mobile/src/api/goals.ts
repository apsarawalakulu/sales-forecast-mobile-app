import { apiRequest, buildQuery } from '@/api/client';
import type {
  CreateCompanyGoalInput,
  CreateGoalInput,
  GoalGrid,
  GoalList,
  Rep,
  SalesGoal,
  UpdateGoalMonthsInput,
} from '@/api/types';

export async function apiListGoals(): Promise<GoalList> {
  const response = await apiRequest<{ data: GoalList }>('/goals');
  return response.data;
}

export async function apiGoalGrid(goalId: number, asOf?: string): Promise<GoalGrid> {
  const response = await apiRequest<{ data: GoalGrid }>(
    `/goals/${goalId}${buildQuery({ as_of: asOf })}`,
  );

  return response.data;
}

export async function apiCreateGoal(input: CreateGoalInput): Promise<SalesGoal> {
  const response = await apiRequest<{ data: SalesGoal }>('/goals', {
    method: 'POST',
    body: input,
  });

  return response.data;
}

export async function apiCreateCompanyGoal(
  input: CreateCompanyGoalInput,
): Promise<{ company_goal: unknown; goals: SalesGoal[] }> {
  const response = await apiRequest<{ data: { company_goal: unknown; goals: SalesGoal[] } }>(
    '/company-goals',
    { method: 'POST', body: input },
  );

  return response.data;
}

export async function apiUpdateGoalMonths(
  goalId: number,
  input: UpdateGoalMonthsInput,
): Promise<GoalGrid> {
  const response = await apiRequest<{ data: GoalGrid }>(`/goals/${goalId}/months`, {
    method: 'PUT',
    body: input,
  });

  return response.data;
}

export function apiDeleteGoal(goalId: number): Promise<void> {
  return apiRequest<void>(`/goals/${goalId}`, { method: 'DELETE' });
}

export async function apiListReps(): Promise<Rep[]> {
  const response = await apiRequest<{ data: Rep[] }>('/reps');
  return response.data;
}
