import { zodResolver } from '@hookform/resolvers/zod';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';

import { apiListReps } from '@/api/goals';
import {
  apiCreateMySale,
  apiCreateRepSale,
  apiListMySales,
  apiListRepSales,
} from '@/api/sales';
import type { Sale } from '@/api/types';
import { Button } from '@/components/button';
import { Badge, Chip } from '@/components/data';
import {
  Card,
  EmptyState,
  ErrorState,
  InfoBanner,
  LoadingState,
  Screen,
  SectionTitle,
} from '@/components/layout';
import { FormField } from '@/components/text-field';
import { errorMessage } from '@/lib/errors';
import { formatDateTime, formatLKR, nowInput, toInteger } from '@/lib/math';
import { useAuth } from '@/providers/auth-provider';
import { colors, spacing } from '@/theme';

const saleSchema = z.object({
  amount: z
    .string()
    .trim()
    .min(1, 'Sale amount is required')
    .refine((value) => /^\d+$/.test(value) && Number(value) > 0, 'Enter an amount above 0'),
  product: z.string().max(255, 'Keep the product under 255 characters'),
  note: z.string().max(255, 'Keep the note under 255 characters'),
  sold_at: z
    .string()
    .refine(
      (value) =>
        value.trim() === '' ||
        /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/.test(value.trim()),
      'Use YYYY-MM-DD or YYYY-MM-DD HH:mm',
    ),
});

type SaleValues = z.infer<typeof saleSchema>;

export default function SalesScreen() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [repId, setRepId] = useState<number | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isRep = user?.role === 'rep';
  const isCompany = user?.role === 'company';

  const repsQuery = useQuery({
    queryKey: ['reps'],
    queryFn: apiListReps,
    enabled: isCompany,
  });

  const reps = repsQuery.data ?? [];
  const effectiveRepId = repId ?? reps[0]?.id ?? null;
  const salesEnabled = isRep || (isCompany && effectiveRepId !== null);

  const salesQuery = useInfiniteQuery({
    queryKey: ['sales', user?.role, effectiveRepId],
    queryFn: ({ pageParam }) => {
      if (isRep) {
        return apiListMySales({ per_page: 20 }, pageParam);
      }

      if (!effectiveRepId) {
        throw new Error('Select a sales rep first.');
      }

      return apiListRepSales(effectiveRepId, { per_page: 20 }, pageParam);
    },
    initialPageParam: 1,
    enabled: salesEnabled,
    getNextPageParam: (lastPage) =>
      lastPage.meta.current_page < lastPage.meta.last_page
        ? lastPage.meta.current_page + 1
        : undefined,
  });

  const sales = salesQuery.data?.pages.flatMap((page) => page.data) ?? [];
  const totalSales = salesQuery.data?.pages[0]?.meta.total ?? 0;
  const selectedRep = reps.find((rep) => rep.id === effectiveRepId);

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { isSubmitting },
  } = useForm<SaleValues>({
    resolver: zodResolver(saleSchema),
    defaultValues: {
      amount: '',
      product: '',
      note: '',
      sold_at: nowInput(),
    },
  });

  const createMutation = useMutation({
    mutationFn: (values: SaleValues) => {
      const input = {
        amount: toInteger(values.amount),
        product: values.product.trim() || undefined,
        note: values.note.trim() || undefined,
        sold_at: values.sold_at.trim() || undefined,
      };

      if (isRep) {
        return apiCreateMySale(input);
      }

      if (!effectiveRepId) {
        throw new Error('Select a sales rep first.');
      }

      return apiCreateRepSale(effectiveRepId, input);
    },
    onSuccess: (sale) => {
      setSuccessMessage(`Recorded ${formatLKR(sale.amount)}.`);
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['goal'] });
      reset({ amount: '', product: '', note: '', sold_at: nowInput() });
    },
    onError: () => setSuccessMessage(null),
  });

  const onSubmit = handleSubmit((values) => {
    setSuccessMessage(null);
    createMutation.mutate(values);
  });

  if (!isRep && !isCompany) {
    return (
      <Screen title="Sales">
        <ErrorState message="Sales are recorded by company management and sales reps." />
      </Screen>
    );
  }

  return (
    <Screen
      title={isRep ? 'Log a sale' : 'Sales'}
      subtitle={
        isRep
          ? 'Record a sale — goals refresh as soon as it is saved'
          : 'Record sales on behalf of a rep and review recent entries'
      }
      refreshing={salesQuery.isRefetching}
      onRefresh={() => salesQuery.refetch()}
    >
      {isCompany ? (
        <Card>
          <SectionTitle>Sales rep</SectionTitle>

          {repsQuery.isPending ? <LoadingState label="Loading reps…" /> : null}

          {repsQuery.isError ? (
            <ErrorState
              message="Could not load the sales reps."
              onRetry={() => repsQuery.refetch()}
            />
          ) : null}

          {reps.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {reps.map((rep) => (
                <Chip
                  key={rep.id}
                  label={rep.name}
                  selected={effectiveRepId === rep.id}
                  onPress={() => {
                    setRepId(rep.id);
                    setSuccessMessage(null);
                  }}
                  icon="person-outline"
                />
              ))}
            </ScrollView>
          ) : null}
        </Card>
      ) : null}

      <Card>
        <SectionTitle>New sale</SectionTitle>

        <FormField
          control={control}
          name="amount"
          label="Amount (LKR) *"
          placeholder="25000"
          keyboardType="numeric"
        />

        <FormField
          control={control}
          name="product"
          label="Product / service"
          placeholder="Organic dried mango 1kg"
        />

        <FormField
          control={control}
          name="sold_at"
          label="Sold at"
          placeholder="2027-01-15 10:30"
          autoCapitalize="none"
          autoCorrect={false}
          hint="Leave blank to use the current server time."
        />

        <Pressable
          accessibilityRole="button"
          onPress={() =>
            setValue('sold_at', '2027-01-15 10:30', {
              shouldDirty: true,
              shouldValidate: true,
            })
          }
        >
          <Text style={styles.demoLink}>
            Use the seeded demo date · 2027-01-15 10:30
          </Text>
        </Pressable>

        <FormField
          control={control}
          name="note"
          label="Note"
          placeholder="Paid cash at the weekly fair"
          multiline
          numberOfLines={3}
        />

        {successMessage ? <InfoBanner tone="success" message={successMessage} /> : null}

        {createMutation.isError ? (
          <InfoBanner tone="error" message={errorMessage(createMutation.error)} />
        ) : null}

        <Button
          title="Record sale"
          icon="cash-outline"
          loading={isSubmitting || createMutation.isPending}
          disabled={isCompany && effectiveRepId === null}
          onPress={onSubmit}
        />
      </Card>

      <SectionTitle>
        {isCompany && selectedRep
          ? `Recent sales · ${selectedRep.name}`
          : 'Recent sales'}
      </SectionTitle>

      {!salesEnabled ? (
        <InfoBanner
          tone="warning"
          message="Select a sales rep to load their sales history."
        />
      ) : null}

      {salesEnabled && salesQuery.isPending ? (
        <LoadingState label="Loading sales…" />
      ) : null}

      {salesEnabled && salesQuery.isError ? (
        <ErrorState
          message={errorMessage(salesQuery.error)}
          onRetry={() => salesQuery.refetch()}
        />
      ) : null}

      {salesEnabled && !salesQuery.isPending && !salesQuery.isError && sales.length === 0 ? (
        <EmptyState
          title="No sales recorded yet"
          message="Use the form above to record the first sale. Goal progress updates immediately."
        />
      ) : null}

      {salesEnabled && totalSales > 0 ? (
        <Text style={styles.totalLine}>
          {totalSales} sale{totalSales === 1 ? '' : 's'} recorded
        </Text>
      ) : null}

      {sales.map((sale) => (
        <SaleCard key={sale.id} sale={sale} showRep={isCompany} />
      ))}

      {salesQuery.hasNextPage ? (
        <Button
          title={salesQuery.isFetchingNextPage ? 'Loading…' : 'Load more'}
          variant="outline"
          loading={salesQuery.isFetchingNextPage}
          onPress={() => salesQuery.fetchNextPage()}
        />
      ) : null}
    </Screen>
  );
}

function SaleCard({ sale, showRep }: { sale: Sale; showRep: boolean }) {
  return (
    <Card>
      <View style={styles.saleHeader}>
        <View style={styles.saleTitleBlock}>
          <Text style={styles.saleProduct} numberOfLines={1}>
            {sale.product || 'Unspecified product'}
          </Text>
          <Text style={styles.saleMeta}>
            {showRep ? `${sale.rep?.name ?? 'Rep'} · ` : ''}
            {formatDateTime(sale.sold_at)}
          </Text>
        </View>
        <Badge label={formatLKR(sale.amount)} tone="success" />
      </View>

      {sale.note ? <Text style={styles.saleNote}>{sale.note}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  chipRow: { gap: spacing.sm, paddingVertical: 2 },
  demoLink: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.info,
    textDecorationLine: 'underline',
  },
  totalLine: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
  saleHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  saleTitleBlock: { flex: 1 },
  saleProduct: { fontSize: 14, fontWeight: '800', color: colors.text },
  saleMeta: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  saleNote: { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
});
