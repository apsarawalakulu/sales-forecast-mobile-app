import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { apiGoalGrid, apiUpdateGoalMonths } from '@/api/goals';
import type { GoalGrid, GridCell, MonthPhase } from '@/api/types';
import { Button } from '@/components/button';
import { Badge, KpiCard, ProgressBar } from '@/components/data';
import {
  Card,
  ErrorState,
  InfoBanner,
  KeyValue,
  LoadingState,
  Screen,
  SectionTitle,
} from '@/components/layout';
import { TextField } from '@/components/text-field';
import { errorMessage } from '@/lib/errors';
import {
  formatLKR,
  formatPercent,
  monthName,
  todayIso,
} from '@/lib/math';
import { useAuth } from '@/providers/auth-provider';
import { colors, radius, shadow, spacing } from '@/theme';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const phaseTone: Record<MonthPhase, { bg: string; fg: string; label: string }> = {
  past: { bg: colors.neutralSoft, fg: colors.textMuted, label: 'Past' },
  current: { bg: colors.primarySoft, fg: colors.primaryDark, label: 'Current' },
  future: { bg: colors.infoSoft, fg: colors.info, label: 'Future' },
};

export default function GoalDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const goalId = Number(params.id);
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [asOfInput, setAsOfInput] = useState(todayIso());
  const [asOf, setAsOf] = useState(todayIso());
  const [asOfError, setAsOfError] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [targets, setTargets] = useState<Record<number, number>>({});
  const [fixed, setFixed] = useState<Record<number, boolean>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const goalQuery = useQuery({
    queryKey: ['goal', goalId, asOf],
    queryFn: () => apiGoalGrid(goalId, asOf),
    enabled: Number.isFinite(goalId) && goalId > 0,
  });

  const grid = goalQuery.data;
  const isCompany = user?.role === 'company';

  const mutation = useMutation({
    mutationFn: (payload: { targets: Record<number, number>; fixed: Record<number, boolean> }) =>
      apiUpdateGoalMonths(goalId, { ...payload, as_of: asOf }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['goal', goalId, asOf], updated);
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      setEditing(false);
      setSaved(true);
      setSaveError(null);
    },
    onError: (error) => setSaveError(errorMessage(error)),
  });

  const applyAsOf = () => {
    if (!ISO_DATE.test(asOfInput.trim())) {
      setAsOfError('Use YYYY-MM-DD');
      return;
    }

    setAsOfError(null);
    setEditing(false);
    setSaved(false);
    setAsOf(asOfInput.trim());
  };

  const resetAsOf = () => {
    const today = todayIso();
    setAsOfInput(today);
    setAsOf(today);
    setAsOfError(null);
    setEditing(false);
    setSaved(false);
  };

  const beginEditing = (data: GoalGrid) => {
    const nextTargets: Record<number, number> = {};
    const nextFixed: Record<number, boolean> = {};

    data.cells.forEach((cell) => {
      nextTargets[cell.month] = cell.target;
      nextFixed[cell.month] = cell.fixed;
    });

    setTargets(nextTargets);
    setFixed(nextFixed);
    setEditing(true);
    setSaved(false);
    setSaveError(null);
  };

  const allocated = Object.values(targets).reduce((sum, value) => sum + value, 0);
  const annualTarget = grid?.summary.annualTarget ?? 0;
  const diff = annualTarget - allocated;

  const saveMonths = () => {
    setSaveError(null);
    mutation.mutate({ targets, fixed });
  };

  return (
    <Screen
      title={grid?.goal.rep?.name ?? 'Sales goal'}
      subtitle={
        grid
          ? `${grid.goal.year} · ${grid.goal.title}`
          : 'Monthly targets and progress'
      }
      onBack={() => router.back()}
      refreshing={goalQuery.isRefetching}
      onRefresh={() => goalQuery.refetch()}
      right={
        isCompany && grid && !editing ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit monthly targets"
            onPress={() => beginEditing(grid)}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          >
            <Ionicons name="create-outline" size={19} color={colors.primaryDark} />
          </Pressable>
        ) : undefined
      }
      footer={
        editing ? (
          <View style={styles.allocationBar}>
            <View style={styles.allocationValues}>
              <AllocationValue label="Allocated" value={formatLKR(allocated)} />
              <AllocationValue label="Annual target" value={formatLKR(annualTarget)} />
              <AllocationValue
                label="Difference"
                value={formatLKR(diff)}
                tone={diff === 0 ? colors.success : colors.warning}
              />
            </View>
            <View style={styles.allocationActions}>
              <Button
                title="Cancel"
                variant="outline"
                disabled={mutation.isPending}
                onPress={() => {
                  setEditing(false);
                  setSaveError(null);
                }}
                style={styles.flex}
              />
              <Button
                title="Save targets"
                icon="save-outline"
                loading={mutation.isPending}
                onPress={saveMonths}
                style={styles.flex}
              />
            </View>
          </View>
        ) : undefined
      }
    >
      {goalQuery.isPending ? <LoadingState label="Loading the 12-month grid…" /> : null}

      {goalQuery.isError ? (
        <ErrorState
          message={errorMessage(goalQuery.error)}
          onRetry={() => goalQuery.refetch()}
        />
      ) : null}

      {grid ? (
        <>
          <Card>
            <SectionTitle>As-of simulator</SectionTitle>
            <Text style={styles.helper}>
              Caps the grid at a chosen date so you can demo mid-year progress. The
              server recomputes achieved amounts, remaining months and the required
              monthly run rate.
            </Text>
            <TextField
              label="As of"
              value={asOfInput}
              onChangeText={setAsOfInput}
              placeholder="YYYY-MM-DD"
              autoCapitalize="none"
              autoCorrect={false}
              error={asOfError ?? undefined}
            />
            <View style={styles.buttonRow}>
              <Button
                title="Apply date"
                variant="outline"
                icon="calendar-outline"
                onPress={applyAsOf}
                style={styles.flex}
              />
              <Button
                title="Today"
                variant="ghost"
                onPress={resetAsOf}
                style={styles.flex}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                const demoDate = '2027-01-15';
                setAsOfInput(demoDate);
                setAsOf(demoDate);
                setAsOfError(null);
                setEditing(false);
                setSaved(false);
              }}
            >
              <Text style={styles.demoLink}>Use the seeded demo date · 2027-01-15</Text>
            </Pressable>
            <Text style={styles.asOfMeta}>
              Showing grid as of {grid.as_of} · {grid.summary.monthsLeft} month
              {grid.summary.monthsLeft === 1 ? '' : 's'} left
            </Text>
          </Card>

          <View style={styles.kpiGrid}>
            <KpiCard
              label="Annual target"
              value={formatLKR(grid.summary.annualTarget)}
              tone="primary"
            />
            <KpiCard
              label="Achieved"
              value={formatLKR(grid.summary.achieved)}
              hint={formatPercent(
                grid.summary.annualTarget > 0
                  ? (grid.summary.achieved * 100) / grid.summary.annualTarget
                  : 0,
              )}
              tone={grid.summary.achieved >= grid.summary.annualTarget ? 'success' : 'info'}
            />
            <KpiCard
              label="Remaining"
              value={formatLKR(grid.summary.remainingAnnual)}
              tone="warning"
            />
            <KpiCard
              label="Required / month"
              value={
                grid.summary.requiredPerMonth === null
                  ? '—'
                  : formatLKR(grid.summary.requiredPerMonth)
              }
              hint={
                grid.summary.requiredPerMonth === null
                  ? 'No months left'
                  : `${grid.summary.monthsLeft} months`
              }
              tone="accent"
            />
          </View>

          <Card>
            <View style={styles.progressHeader}>
              <Text style={styles.progressLabel}>Annual progress</Text>
              <Text style={styles.progressValue}>
                {formatPercent(
                  grid.summary.annualTarget > 0
                    ? (grid.summary.achieved * 100) / grid.summary.annualTarget
                    : 0,
                )}
              </Text>
            </View>
            <ProgressBar
              value={
                grid.summary.annualTarget > 0
                  ? (grid.summary.achieved * 100) / grid.summary.annualTarget
                  : 0
              }
              height={10}
            />
            <KeyValue label="Year baseline" value={formatLKR(grid.summary.baseline)} />
            <KeyValue
              label="Growth vs baseline"
              value={formatPercent(grid.summary.growthPct)}
            />
            <KeyValue label="Allocated to months" value={formatLKR(grid.summary.allocated)} />
            <KeyValue
              label="Unallocated difference"
              value={formatLKR(grid.summary.diff)}
            />
          </Card>

          {saved ? (
            <InfoBanner tone="success" message="Monthly targets were saved and rebalanced." />
          ) : null}

          {saveError ? <InfoBanner tone="error" message={saveError} /> : null}

          {editing ? (
            <InfoBanner
              tone="info"
              message="Edit a month target, then lock the months that must not move. Saving rebalances the flexible months so the annual target is preserved."
            />
          ) : null}

          {grid.cells.map((cell) => (
            <MonthCard
              key={cell.month}
              cell={cell}
              editing={editing}
              value={targets[cell.month] ?? cell.target}
              isFixed={fixed[cell.month] ?? cell.fixed}
              onChangeTarget={(value) =>
                setTargets((current) => ({ ...current, [cell.month]: value }))
              }
              onToggleFixed={() =>
                setFixed((current) => ({ ...current, [cell.month]: !current[cell.month] }))
              }
            />
          ))}

          {!isCompany ? (
            <InfoBanner
              tone="info"
              message="Read-only view. Company management owns the monthly target plan."
            />
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

function MonthCard({
  cell,
  editing,
  value,
  isFixed,
  onChangeTarget,
  onToggleFixed,
}: {
  cell: GridCell;
  editing: boolean;
  value: number;
  isFixed: boolean;
  onChangeTarget: (value: number) => void;
  onToggleFixed: () => void;
}) {
  const tone = phaseTone[cell.phase];

  return (
    <Card style={styles.monthCard}>
      <View style={styles.monthHeader}>
        <View style={styles.monthTitleBlock}>
          <Text style={styles.monthTitle}>{monthName(cell.month)}</Text>
          <Text style={styles.monthPhase}>{cell.label}</Text>
        </View>
        <View style={styles.monthBadges}>
          <Badge label={tone.label} tone={cell.phase === 'current' ? 'primary' : 'neutral'} />
          {isFixed ? <Badge label="Fixed" tone="warning" /> : null}
        </View>
      </View>

      {editing ? (
        <>
          <TextField
            label="Target"
            value={value === 0 ? '0' : String(value)}
            onChangeText={(text) => onChangeTarget(Math.max(0, Math.round(Number(text.replace(/[^\d]/g, '')) || 0)))}
            keyboardType="numeric"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: isFixed }}
            onPress={onToggleFixed}
            style={({ pressed }) => [
              styles.fixedToggle,
              isFixed && styles.fixedToggleOn,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name={isFixed ? 'lock-closed' : 'lock-open-outline'}
              size={15}
              color={isFixed ? colors.warning : colors.textMuted}
            />
            <Text
              style={[styles.fixedToggleText, isFixed && styles.fixedToggleTextOn]}
            >
              {isFixed ? 'Locked month' : 'Flexible month'}
            </Text>
          </Pressable>
        </>
      ) : (
        <View style={styles.monthFigures}>
          <MonthFigure label="Target" value={formatLKR(cell.target)} />
          <MonthFigure label="Achieved" value={formatLKR(cell.achieved)} />
          <MonthFigure
            label="Remaining"
            value={formatLKR(Math.max(0, cell.remaining))}
            tone={cell.remaining > 0 ? colors.warning : colors.success}
          />
          <MonthFigure label="Progress" value={formatPercent(cell.pct)} />
        </View>
      )}

      {!editing ? (
        <ProgressBar
          value={cell.pct}
          tone={cell.pct >= 100 ? 'success' : cell.phase === 'current' ? 'primary' : 'info'}
        />
      ) : null}

      {!editing && cell.daysLeft !== null ? (
        <Text style={styles.daysLeft}>{cell.daysLeft} day(s) left in this month</Text>
      ) : null}
    </Card>
  );
}

function MonthFigure({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <View style={styles.monthFigure}>
      <Text style={styles.monthFigureLabel}>{label}</Text>
      <Text style={[styles.monthFigureValue, tone ? { color: tone } : null]}>{value}</Text>
    </View>
  );
}

function AllocationValue({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <View style={styles.allocationValue}>
      <Text style={styles.allocationLabel}>{label}</Text>
      <Text style={[styles.allocationAmount, tone ? { color: tone } : null]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  helper: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },
  buttonRow: { flexDirection: 'row', gap: spacing.sm },
  asOfMeta: { fontSize: 11, color: colors.textFaint },
  demoLink: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.info,
    textDecorationLine: 'underline',
  },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressLabel: { fontSize: 13, fontWeight: '700', color: colors.text },
  progressValue: { fontSize: 15, fontWeight: '800', color: colors.primaryDark },
  monthCard: { gap: spacing.sm },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  monthTitleBlock: { flex: 1 },
  monthTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  monthPhase: { fontSize: 11, color: colors.textMuted },
  monthBadges: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' },
  monthFigures: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  monthFigure: { flexBasis: '47%', flexGrow: 1, gap: 2 },
  monthFigureLabel: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    color: colors.textMuted,
  },
  monthFigureValue: { fontSize: 13, fontWeight: '800', color: colors.text },
  daysLeft: { fontSize: 11, color: colors.textFaint },
  fixedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  fixedToggleOn: { backgroundColor: colors.warningSoft, borderColor: colors.warning },
  fixedToggleText: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  fixedToggleTextOn: { color: colors.warning },
  allocationBar: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
    ...shadow.floating,
  },
  allocationValues: { flexDirection: 'row', gap: spacing.sm },
  allocationValue: { flex: 1, gap: 1 },
  allocationLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  allocationAmount: { fontSize: 13, fontWeight: '800', color: colors.text },
  allocationActions: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
});
