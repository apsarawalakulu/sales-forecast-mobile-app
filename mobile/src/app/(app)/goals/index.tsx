import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { apiListGoals } from '@/api/goals';
import type { CompanyGoal, SalesGoal } from '@/api/types';
import { Button } from '@/components/button';
import { Badge, KpiCard, ProgressBar, Segmented } from '@/components/data';
import {
  Card,
  EmptyState,
  ErrorState,
  InfoBanner,
  LoadingState,
  Screen,
  SectionTitle,
} from '@/components/layout';
import { formatLKR, formatPercent } from '@/lib/math';
import { useAuth } from '@/providers/auth-provider';
import { colors, shadow, spacing } from '@/theme';

type GoalTab = 'company' | 'rep';

export default function GoalsIndexScreen() {
  const { user } = useAuth();
  const [tab, setTab] = useState<GoalTab>(user?.role === 'rep' ? 'rep' : 'company');
  const canManage = user?.role === 'company';

  const goalsQuery = useQuery({
    queryKey: ['goals'],
    queryFn: apiListGoals,
  });

  const companyGoals = goalsQuery.data?.company_goals ?? [];
  const repGoals = goalsQuery.data?.goals ?? [];
  const visible = tab === 'company' ? companyGoals : repGoals;

  return (
    <Screen
      title={user?.role === 'rep' ? 'My target' : 'Goals & targets'}
      subtitle="Annual targets cascade to monthly rep targets"
      refreshing={goalsQuery.isRefetching}
      onRefresh={() => goalsQuery.refetch()}
      fab={
        canManage ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create a goal"
            onPress={() => router.push('/goals/new')}
            style={({ pressed }) => [styles.fab, pressed && styles.pressed]}
          >
            <Ionicons name="add" size={28} color={colors.white} />
          </Pressable>
        ) : undefined
      }
    >
      <Segmented
        options={[
          { value: 'company', label: 'Company', count: companyGoals.length },
          { value: 'rep', label: 'Rep', count: repGoals.length },
        ]}
        value={tab}
        onChange={setTab}
      />

      {goalsQuery.isPending ? <LoadingState label="Loading goals…" /> : null}

      {goalsQuery.isError ? (
        <ErrorState
          message="Could not load goals."
          onRetry={() => goalsQuery.refetch()}
        />
      ) : null}

      {!goalsQuery.isPending && !goalsQuery.isError && visible.length === 0 ? (
        <EmptyState
          title={tab === 'company' ? 'No company goals yet' : 'No rep goals yet'}
          message={
            canManage
              ? 'Create a company cascade or a single rep goal to get started.'
              : 'Your company management team has not assigned a target for this year yet.'
          }
          action={
            canManage ? (
              <Button
                title="Create a goal"
                variant="outline"
                icon="add-circle-outline"
                onPress={() => router.push('/goals/new')}
              />
            ) : undefined
          }
        />
      ) : null}

      {tab === 'company'
        ? companyGoals.map((goal) => <CompanyGoalCard key={goal.id} goal={goal} />)
        : repGoals.map((goal) => (
            <RepGoalCard key={goal.id} goal={goal} canOpen />
          ))}

      {canManage ? (
        <InfoBanner
          tone="info"
          message="Company cascade goals split each product target evenly across the selected reps. Open a rep goal to edit its monthly plan."
        />
      ) : null}
    </Screen>
  );
}

function CompanyGoalCard({ goal }: { goal: CompanyGoal }) {
  const achieved = goal.achieved ?? 0;
  const target = goal.total_annual_target;
  const pct = goal.progress_pct ?? (target > 0 ? (achieved * 100) / target : 0);

  return (
    <Card>
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleBlock}>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {goal.title}
          </Text>
          <Text style={styles.cardMeta}>Company goal · {goal.year}</Text>
        </View>
        <Badge label={`${goal.assigned_rep_ids.length} reps`} tone="primary" />
      </View>

      <View style={styles.kpiRow}>
        <KpiCard label="Annual target" value={formatLKR(target)} tone="primary" />
        <KpiCard
          label="Achieved"
          value={formatLKR(achieved)}
          hint={formatPercent(pct)}
          tone={pct >= 100 ? 'success' : 'info'}
        />
      </View>

      <ProgressBar value={pct} tone={pct >= 100 ? 'success' : 'primary'} />

      <SectionTitle>Products</SectionTitle>
      {goal.products.length === 0 ? (
        <Text style={styles.muted}>No product breakdown recorded.</Text>
      ) : (
        goal.products.map((product, index) => (
          <View key={`${product.name}-${index}`} style={styles.productRow}>
            <View style={styles.productNameBlock}>
              <Text style={styles.productName} numberOfLines={1}>
                {product.name}
              </Text>
              <Text style={styles.productHint}>Annual target</Text>
            </View>
            <Text style={styles.productValue}>{formatLKR(product.annual_target)}</Text>
          </View>
        ))
      )}
    </Card>
  );
}

function RepGoalCard({ goal, canOpen }: { goal: SalesGoal; canOpen: boolean }) {
  const target = goal.target_amount;
  const achieved = goal.achieved ?? 0;
  const pct = goal.progress_pct ?? (target > 0 ? (achieved * 100) / target : 0);

  return (
    <Pressable
      accessibilityRole="button"
      disabled={!canOpen}
      onPress={() => router.push(`/goals/${goal.id}`)}
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      <Card>
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleBlock}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {goal.rep?.name ?? 'Sales rep'}
            </Text>
            <Text style={styles.cardMeta}>
              {goal.year} · {goal.title}
            </Text>
          </View>
          {canOpen ? (
            <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
          ) : null}
        </View>

        <View style={styles.kpiRow}>
          <KpiCard label="Target" value={formatLKR(target)} tone="primary" />
          <KpiCard
            label="Achieved"
            value={formatLKR(achieved)}
            hint={formatPercent(pct)}
            tone={pct >= 100 ? 'success' : 'info'}
          />
        </View>

        <ProgressBar value={pct} tone={pct >= 100 ? 'success' : 'primary'} />

        {goal.baseline_amount > 0 ? (
          <Text style={styles.muted}>Baseline {formatLKR(goal.baseline_amount)}</Text>
        ) : null}
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  cardTitleBlock: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  cardMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 5,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  productNameBlock: { flex: 1 },
  productName: { fontSize: 13, fontWeight: '700', color: colors.text },
  productHint: { fontSize: 10, color: colors.textFaint },
  productValue: { fontSize: 13, fontWeight: '800', color: colors.primaryDark },
  muted: { fontSize: 12, color: colors.textMuted },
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
