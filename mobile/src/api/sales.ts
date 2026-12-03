import { apiRequest, buildQuery } from '@/api/client';
import type { CreateSaleInput, Paginated, Sale } from '@/api/types';

export interface SaleListParams {
  from?: string;
  to?: string;
  per_page?: number;
}

export function apiListMySales(params: SaleListParams, page = 1): Promise<Paginated<Sale>> {
  return apiRequest<Paginated<Sale>>(
    `/reps/me/sales${buildQuery({ ...params, page })}`,
  );
}

export function apiListRepSales(
  repId: number,
  params: SaleListParams,
  page = 1,
): Promise<Paginated<Sale>> {
  return apiRequest<Paginated<Sale>>(
    `/reps/${repId}/sales${buildQuery({ ...params, page })}`,
  );
}

export async function apiCreateMySale(input: CreateSaleInput): Promise<Sale> {
  const response = await apiRequest<{ data: Sale }>('/reps/me/sales', {
    method: 'POST',
    body: input,
  });

  return response.data;
}

export async function apiCreateRepSale(repId: number, input: CreateSaleInput): Promise<Sale> {
  const response = await apiRequest<{ data: Sale }>(`/reps/${repId}/sales`, {
    method: 'POST',
    body: input,
  });

  return response.data;
}
