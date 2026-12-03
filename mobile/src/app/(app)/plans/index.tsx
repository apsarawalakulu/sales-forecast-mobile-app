import { Ionicons } from '@expo/vector-icons';
import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { apiListPlans, type PlanListParams } from '@/api/plans';
import type { ApprovalStatus, PlanSummary } from '@/api/types';
import { Badge } from '@/components/data';
import {
  Card,
  EmptyState,
  ErrorState,
  InfoBanner,
  LoadingState,
  Screen,
} from '@/components/layout';
import { Button } from '@/components/button';
import { formatDate, formatDateTime } from '@/lib/math';
import { statusFilters, statusTones } from '@/lib/status';
import { useAuth } from '@/providers/auth-provider';
import { colors, radius, shadow, spacing } from '@/theme';

type StatusFilter = 'all' | ApprovalStatus;

export default function PlansIndexScreen() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const canCreate = user?.role === 'officer';

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  const params: PlanListParams = {
    search: debouncedSearch || undefined,
    status: status === 'all' ? undefined : status,
    per_page: 20,
  };

  const plansQuery = useInfiniteQuery({
    queryKey: ['plans', debouncedSearch, status],
    queryFn: ({ pageParam }) => apiListPlans(params, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.meta.current_page < lastPage.meta.last_page
        ? lastPage.meta.current_page + 1
        : undefined,
  });

  const plans = plansQuery.data?.pages.flatMap((page) => page.data) ?? [];
  const total = plansQuery.data?.pages[0]?.meta.total ?? 0;

  return (
    <Screen
      title="Marketing Plans"
      subtitle={`${total} plan${total === 1 ? '' : 's'} matching this view`}
      refreshing={plansQuery.isRefetching}
      onRefresh={() => plansQuery.refetch()}
      fab={
        canCreate ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create marketing plan"
            onPress={() => router.push('/plans/new')}
            style={({ pressed }) => [styles.fab, pressed && styles.pressed]}
          >
            <Ionicons name="add" size={28} color={colors.white} />
          </Pressable>
        ) : undefined
      }
    >
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={colors.textFaint} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search business, owner, division…"
          placeholderTextColor={colors.textFaint}
          style={styles.searchInput}
          autoCapitalize="none"
          returnKeyType="search"
        />
        {search ? (
          <Pressable onPress={() => setSearch('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.textFaint} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        {statusFilters.map((filter) => {
          const selected = status === filter.value;

          return (
            <Pressable
              key={filter.value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setStatus(filter.value)}
              style={({ pressed }) => [
                styles.filterChip,
                selected && styles.filterChipSelected,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  selected && styles.filterChipTextSelected,
                ]}
              >
                {filter.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {plansQuery.isPending ? <LoadingState label="Loading plans…" /> : null}

      {plansQuery.isError ? (
        <ErrorState
          message="Could not load marketing plans."
          onRetry={() => plansQuery.refetch()}
        />
      ) : null}

      {!plansQuery.isPending && !plansQuery.isError && plans.length === 0 ? (
        <EmptyState
          title="No plans found"
          message={
            debouncedSearch || status !== 'all'
              ? 'Try a different search or status filter.'
              : 'Create the first marketing plan for this division.'
          }
          action={
            canCreate ? (
              <Button
                title="Create a plan"
                variant="outline"
                icon="add-circle-outline"
                onPress={() => router.push('/plans/new')}
              />
            ) : undefined
          }
        />
      ) : null}

      {plans.map((plan) => (
        <PlanCard key={plan.id} plan={plan} />
      ))}

      {plansQuery.hasNextPage ? (
        <Button
          title={plansQuery.isFetchingNextPage ? 'Loading…' : 'Load more'}
          variant="outline"
          loading={plansQuery.isFetchingNextPage}
          onPress={() => plansQuery.fetchNextPage()}
        />
      ) : null}

      {!canCreate ? (
        <InfoBanner
          tone="info"
          message="Plans are read-only for company accounts. EDO officers create and review them."
        />
      ) : null}
    </Screen>
  );
}

function PlanCard({ plan }: { plan: PlanSummary }) {
  const tone = statusTones[plan.approval_status];

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/plans/${plan.id}`)}
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      <Card>
        <View style={styles.cardHeader}>
          <Text style={styles.businessName} numberOfLines={2}>
            {plan.business_name || 'Untitled plan'}
          </Text>
          <Badge label={tone.label} tone={badgeToneForStatus(plan.approval_status)} />
        </View>

        <Text style={styles.owner} numberOfLines={1}>
          {plan.entrepreneur_name || 'No entrepreneur name'}
        </Text>

        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={14} color={colors.textMuted} />
          <Text style={styles.metaText} numberOfLines={1}>
            {plan.divisional_secretariat || 'No division'}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <Ionicons name="cube-outline" size={14} color={colors.textMuted} />
          <Text style={styles.metaText} numberOfLines={1}>
            {plan.main_product || 'No product summary'}
          </Text>
        </View>

        <View style={styles.cardFooter}>
          <Text style={styles.period}>
            {formatDate(plan.plan_period_start)} → {formatDate(plan.plan_period_end)}
          </Text>
          <Text style={styles.updated}>{formatDateTime(plan.updated_at)}</Text>
        </View>
      </Card>
    </Pressable>
  );
}

function badgeToneForStatus(status: ApprovalStatus) {
  switch (status) {
    case 'approved':
      return 'success' as const;
    case 'recommended':
      return 'warning' as const;
    case 'rejected':
      return 'danger' as const;
    case 'submitted':
      return 'info' as const;
    default:
      return 'neutral' as const;
  }
}

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    minHeight: 46,
  },
  searchInput: { flex: 1, fontSize: 14, color: colors.text, paddingVertical: spacing.sm },
  chips: { gap: spacing.sm, paddingVertical: 2 },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filterChipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterChipText: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  filterChipTextSelected: { color: colors.white },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  businessName: { flex: 1, fontSize: 16, fontWeight: '800', color: colors.text },
  owner: { fontSize: 13, color: colors.textMuted },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { flex: 1, fontSize: 12, color: colors.textMuted },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  period: { fontSize: 11, fontWeight: '700', color: colors.primaryDark },
  updated: { fontSize: 10, color: colors.textFaint },
  fab: {
    position: 'absolute',
    right: spacing.xl,
    bottom: spacing.xl,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    ...shadow.floating,
  },
  pressed: { opacity: 0.75 },
});
