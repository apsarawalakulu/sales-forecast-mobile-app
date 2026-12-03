import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { z } from 'zod';

import { apiGetPlan, apiReviewPlan } from '@/api/plans';
import type {
  ActionPlanRow,
  Competitor,
  ExpenseBudgetRow,
  LongtermForecastRow,
  MonthlyForecastRow,
  PlanDocument,
  SevenPFactor,
  Strategies4P,
  SupplyCapacity,
  TargetCustomerProfile,
} from '@/api/types';
import { Button } from '@/components/button';
import { Badge } from '@/components/data';
import {
  Accordion,
  Card,
  Divider,
  ErrorState,
  InfoBanner,
  KeyValue,
  LoadingState,
  Screen,
  SectionTitle,
} from '@/components/layout';
import { TextField } from '@/components/text-field';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatDateTime, formatLKR, formatNumber, monthName } from '@/lib/math';
import { statusTones } from '@/lib/status';
import { useAuth } from '@/providers/auth-provider';
import { colors, radius, shadow, spacing } from '@/theme';

const reviewSchema = z.object({
  approval_status: z.enum(['recommended', 'approved', 'rejected']),
  recommendation_notes: z
    .string()
    .max(2000, 'Keep the recommendation under 2000 characters'),
});

type ReviewValues = z.infer<typeof reviewSchema>;

export default function PlanDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const planId = Number(params.id);
  const { user } = useAuth();
  const [reviewOpen, setReviewOpen] = useState(false);

  const planQuery = useQuery({
    queryKey: ['plan', planId],
    queryFn: () => apiGetPlan(planId),
    enabled: Number.isFinite(planId) && planId > 0,
  });

  const plan = planQuery.data;
  const tone = plan ? statusTones[plan.approval_status] : null;

  return (
    <Screen
      title={plan?.business_name || 'Marketing plan'}
      subtitle={plan?.entrepreneur_name || undefined}
      onBack={() => router.back()}
      refreshing={planQuery.isRefetching}
      onRefresh={() => planQuery.refetch()}
      right={
        plan && user?.is_officer ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit plan"
            onPress={() => router.push(`/plans/edit/${plan.id}`)}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          >
            <Ionicons name="create-outline" size={19} color={colors.primaryDark} />
          </Pressable>
        ) : undefined
      }
    >
      {planQuery.isPending ? <LoadingState label="Loading plan…" /> : null}

      {planQuery.isError ? (
        <ErrorState
          message={errorMessage(planQuery.error)}
          onRetry={() => planQuery.refetch()}
        />
      ) : null}

      {plan && tone ? (
        <>
          <View style={[styles.statusBanner, { backgroundColor: tone.bg }]}>
            <View style={styles.statusHeader}>
              <Ionicons
                name={
                  plan.approval_status === 'approved'
                    ? 'checkmark-circle'
                    : plan.approval_status === 'rejected'
                      ? 'close-circle'
                      : plan.approval_status === 'recommended'
                        ? 'star'
                        : 'document-text'
                }
                size={20}
                color={tone.fg}
              />
              <Text style={[styles.statusLabel, { color: tone.fg }]}>{tone.label}</Text>
            </View>

            {plan.recommended_by ? (
              <Text style={styles.statusMeta}>Recommended by {plan.recommended_by}</Text>
            ) : null}
            {plan.recommendation_notes ? (
              <Text style={styles.statusNotes}>{plan.recommendation_notes}</Text>
            ) : null}
            {plan.approved_at ? (
              <Text style={styles.statusMeta}>
                Approved {formatDateTime(plan.approved_at)}
              </Text>
            ) : null}
          </View>

          {user?.is_officer ? (
            <Card>
              <SectionTitle>EDO review</SectionTitle>
              <Text style={styles.helper}>
                Record a recommendation, approval or rejection. This is the same
                decision the web dashboard shows.
              </Text>
              <Button
                title="Record EDO decision"
                variant="outline"
                icon="ribbon-outline"
                onPress={() => setReviewOpen(true)}
              />
            </Card>
          ) : (
            <InfoBanner
              tone="info"
              message="Read-only view. The assigned EDO officer records the approval decision."
            />
          )}

          <Accordion title="Header profile" defaultOpen>
            <KeyValue label="Business" value={plan.business_name || '—'} />
            <KeyValue label="Entrepreneur" value={plan.entrepreneur_name || '—'} />
            <KeyValue
              label="Divisional secretariat"
              value={plan.divisional_secretariat || '—'}
            />
            <KeyValue label="Registered number" value={plan.registered_number || '—'} />
            <KeyValue label="Telephone" value={plan.telephone || '—'} />
            <KeyValue label="Email" value={plan.email || '—'} />
            <KeyValue label="Main product" value={plan.main_product || '—'} />
            <KeyValue
              label="Plan period"
              value={`${formatDate(plan.plan_period_start)} → ${formatDate(plan.plan_period_end)}`}
            />
          </Accordion>

          <Accordion title="1. Purpose & executive summary">
            <TextBlock value={plan.purpose_executive_summary} />
          </Accordion>

          <Accordion title="2. Product / service description">
            <TextBlock label="Main products & services" value={plan.main_products_services} />
            <TextBlock label="Future products & services" value={plan.future_products_services} />
          </Accordion>

          <Accordion title="3. Target market & customers">
            <TextBlock label="Current market areas" value={plan.market_areas_current} />
            <TextBlock label="Future market areas" value={plan.market_areas_future} />
            <Divider />
            <Text style={styles.blockLabel}>Target customer profiles</Text>
            {plan.target_customer_profiles.length === 0 ? (
              <Text style={styles.emptyText}>No customer profiles added.</Text>
            ) : (
              plan.target_customer_profiles.map((profile, index) => (
                <TargetProfileCard key={index} profile={profile} index={index} />
              ))
            )}
          </Accordion>

          <Accordion title="4. Competitors & supply capacity">
            <Text style={styles.blockLabel}>Competitors</Text>
            {plan.competitors.length === 0 ? (
              <Text style={styles.emptyText}>No competitors added.</Text>
            ) : (
              plan.competitors.map((competitor, index) => (
                <CompetitorCard key={index} competitor={competitor} index={index} />
              ))
            )}

            <Divider />
            <Text style={styles.blockLabel}>Supply capacity</Text>
            {plan.supply_capacities.length === 0 ? (
              <Text style={styles.emptyText}>No supply capacity rows added.</Text>
            ) : (
              plan.supply_capacities.map((capacity, index) => (
                <SupplyCapacityCard key={index} capacity={capacity} index={index} />
              ))
            )}
          </Accordion>

          <Accordion title="5. Competitive 7 Ps">
            {plan.competitive_7ps.length === 0 ? (
              <Text style={styles.emptyText}>No 7 Ps rows added.</Text>
            ) : (
              plan.competitive_7ps.map((factor, index) => (
                <SevenPCard key={index} factor={factor} index={index} />
              ))
            )}
          </Accordion>

          <Accordion title="6. SWOT analysis">
            <TextBlock label="Strengths" value={plan.swot_strengths} />
            <TextBlock label="Weaknesses" value={plan.swot_weaknesses} />
            <TextBlock label="Opportunities" value={plan.swot_opportunities} />
            <TextBlock label="Threats" value={plan.swot_threats} />
          </Accordion>

          <Accordion title="7. 4 Ps strategies">
            {plan.strategies_4ps.length === 0 ? (
              <Text style={styles.emptyText}>No strategies added.</Text>
            ) : (
              plan.strategies_4ps.map((strategy, index) => (
                <StrategiesCard key={index} strategy={strategy} index={index} />
              ))
            )}
          </Accordion>

          <Accordion title="8. Marketing expense budget">
            <BudgetSummary rows={plan.marketing_expense_budget} />
            {plan.marketing_expense_budget.length === 0 ? (
              <Text style={styles.emptyText}>No budget rows added.</Text>
            ) : (
              plan.marketing_expense_budget.map((row, index) => (
                <BudgetRow key={index} row={row} />
              ))
            )}
          </Accordion>

          <Accordion title="9. Sales income forecasts">
            <Text style={styles.blockLabel}>Monthly forecast (year 1)</Text>
            {plan.sales_forecast_monthly.length === 0 ? (
              <Text style={styles.emptyText}>No monthly forecast rows.</Text>
            ) : (
              plan.sales_forecast_monthly.map((row, index) => (
                <MonthlyForecastCard key={index} row={row} />
              ))
            )}

            <Divider />
            <Text style={styles.blockLabel}>Long-term forecast (3 years)</Text>
            {plan.sales_forecast_longterm.length === 0 ? (
              <Text style={styles.emptyText}>No long-term forecast rows.</Text>
            ) : (
              plan.sales_forecast_longterm.map((row, index) => (
                <LongtermForecastCard key={index} row={row} />
              ))
            )}
          </Accordion>

          <Accordion title="10. Action plan & monitoring">
            {plan.action_plans.length === 0 ? (
              <Text style={styles.emptyText}>No action plan rows added.</Text>
            ) : (
              plan.action_plans.map((action, index) => (
                <ActionPlanCard key={index} action={action} index={index} />
              ))
            )}
          </Accordion>
        </>
      ) : null}

      {plan && reviewOpen ? (
        <ReviewModal plan={plan} onClose={() => setReviewOpen(false)} />
      ) : null}
    </Screen>
  );
}

function TextBlock({
  label,
  value,
}: {
  label?: string;
  value: string | null | undefined;
}) {
  return (
    <View style={styles.textBlock}>
      {label ? <Text style={styles.blockLabel}>{label}</Text> : null}
      <Text style={styles.blockText}>{value?.trim() ? value : '—'}</Text>
    </View>
  );
}

function TargetProfileCard({
  profile,
  index,
}: {
  profile: TargetCustomerProfile;
  index: number;
}) {
  return (
    <View style={styles.nestedCard}>
      <Text style={styles.nestedTitle}>Profile {index + 1}</Text>
      <KeyValue label="Product / service" value={profile.product_service || '—'} />
      <KeyValue label="Targeted area" value={profile.targeted_area || '—'} />
      <TextBlock label="Customer goals" value={profile.goals_customers} />
    </View>
  );
}

function CompetitorCard({
  competitor,
  index,
}: {
  competitor: Competitor;
  index: number;
}) {
  return (
    <View style={styles.nestedCard}>
      <Text style={styles.nestedTitle}>{competitor.name || `Competitor ${index + 1}`}</Text>
      <KeyValue label="Active area" value={competitor.active_area || '—'} />
      <TextBlock label="Key strengths" value={competitor.key_strengths} />
      <TextBlock
        label="Weaknesses / opportunities"
        value={competitor.weaknesses_opportunities}
      />
    </View>
  );
}

function SupplyCapacityCard({
  capacity,
  index,
}: {
  capacity: SupplyCapacity;
  index: number;
}) {
  return (
    <View style={styles.nestedCard}>
      <Text style={styles.nestedTitle}>
        {capacity.product_service || `Capacity ${index + 1}`}
      </Text>
      <KeyValue label="Demand" value={capacity.demand_nature || '—'} />
      <KeyValue label="Monthly capacity" value={capacity.monthly_capacity || '—'} />
      <KeyValue label="Annual capacity" value={capacity.annual_capacity || '—'} />
    </View>
  );
}

function SevenPCard({ factor, index }: { factor: SevenPFactor; index: number }) {
  return (
    <View style={styles.nestedCard}>
      <Text style={styles.nestedTitle}>{factor.factor || `Factor ${index + 1}`}</Text>
      <TextBlock label="Our business" value={factor.our_business} />
      <TextBlock label="Competitor 01" value={factor.competitor_01} />
      <TextBlock label="Competitor 02" value={factor.competitor_02} />
    </View>
  );
}

function StrategiesCard({
  strategy,
  index,
}: {
  strategy: Strategies4P;
  index: number;
}) {
  return (
    <View style={styles.nestedCard}>
      <Text style={styles.nestedTitle}>Strategy {index + 1}</Text>
      <TextBlock label="Product" value={strategy.product} />
      <TextBlock label="Price" value={strategy.price} />
      <TextBlock label="Place" value={strategy.place} />
      <TextBlock label="Promotion" value={strategy.promotion} />
    </View>
  );
}

function BudgetSummary({ rows }: { rows: ExpenseBudgetRow[] }) {
  const totals = rows.reduce(
    (sum, row) => ({
      existing: sum.existing + (Number(row.existing_year) || 0),
      year1: sum.year1 + (Number(row.proposed_year1) || 0),
      year2: sum.year2 + (Number(row.proposed_year2) || 0),
      year3: sum.year3 + (Number(row.proposed_year3) || 0),
    }),
    { existing: 0, year1: 0, year2: 0, year3: 0 },
  );

  return (
    <View style={styles.totalRow}>
      <TotalPill label="Existing" value={totals.existing} />
      <TotalPill label="Year 1" value={totals.year1} />
      <TotalPill label="Year 2" value={totals.year2} />
      <TotalPill label="Year 3" value={totals.year3} />
    </View>
  );
}

function TotalPill({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.totalPill}>
      <Text style={styles.totalLabel}>{label}</Text>
      <Text style={styles.totalValue}>{formatNumber(value)}</Text>
    </View>
  );
}

function BudgetRow({ row }: { row: ExpenseBudgetRow }) {
  return (
    <View style={styles.nestedCard}>
      <Text style={styles.nestedTitle}>{row.item || 'Budget item'}</Text>
      <KeyValue label="Existing year" value={formatLKR(row.existing_year)} />
      <KeyValue label="Proposed year 1" value={formatLKR(row.proposed_year1)} />
      <KeyValue label="Proposed year 2" value={formatLKR(row.proposed_year2)} />
      <KeyValue label="Proposed year 3" value={formatLKR(row.proposed_year3)} />
    </View>
  );
}

function monthlyTotal(row: MonthlyForecastRow): number {
  return (
    (Number(row.m1) || 0) +
    (Number(row.m2) || 0) +
    (Number(row.m3) || 0) +
    (Number(row.m4) || 0) +
    (Number(row.m5) || 0) +
    (Number(row.m6) || 0) +
    (Number(row.m7) || 0) +
    (Number(row.m8) || 0) +
    (Number(row.m9) || 0) +
    (Number(row.m10) || 0) +
    (Number(row.m11) || 0) +
    (Number(row.m12) || 0)
  );
}

function MonthlyForecastCard({ row }: { row: MonthlyForecastRow }) {
  const total = monthlyTotal(row);

  return (
    <View style={styles.nestedCard}>
      <View style={styles.rowBetween}>
        <Text style={styles.nestedTitle}>{row.product_service || 'Product'}</Text>
        <Badge label={formatLKR(total)} tone="primary" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.monthStrip}>
          {Array.from({ length: 12 }, (_, index) => {
            const month = index + 1;
            const key = `m${month}` as keyof MonthlyForecastRow;
            const value = Number(row[key]) || 0;

            return (
              <View key={month} style={styles.monthPill}>
                <Text style={styles.monthPillLabel}>{monthName(month).slice(0, 3)}</Text>
                <Text style={styles.monthPillValue}>{formatNumber(value)}</Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

function LongtermForecastCard({ row }: { row: LongtermForecastRow }) {
  return (
    <View style={styles.nestedCard}>
      <Text style={styles.nestedTitle}>{row.product_service || 'Product'}</Text>
      <KeyValue label="Base year" value={formatLKR(row.base_year)} />
      <KeyValue label="Proposed year 1" value={formatLKR(row.proposed_year1)} />
      <KeyValue label="Proposed year 2" value={formatLKR(row.proposed_year2)} />
      <KeyValue label="Proposed year 3" value={formatLKR(row.proposed_year3)} />
    </View>
  );
}

function ActionPlanCard({ action, index }: { action: ActionPlanRow; index: number }) {
  return (
    <View style={styles.nestedCard}>
      <View style={styles.rowBetween}>
        <Text style={styles.nestedTitle}>{action.task || `Action ${index + 1}`}</Text>
        <Badge
          label={action.status || 'Pending'}
          tone={action.status === 'Completed' ? 'success' : 'neutral'}
        />
      </View>
      <KeyValue label="Responsible" value={action.responsible_person || '—'} />
      <KeyValue label="Time frame" value={action.time_frame || '—'} />
    </View>
  );
}

function ReviewModal({
  plan,
  onClose,
}: {
  plan: PlanDocument;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<ReviewValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      approval_status: 'recommended',
      recommendation_notes: plan.recommendation_notes ?? '',
    },
  });

  const selectedStatus = useWatch({ control, name: 'approval_status' });

  const mutation = useMutation({
    mutationFn: (values: ReviewValues) =>
      apiReviewPlan(plan.id, {
        approval_status: values.approval_status,
        recommendation_notes: values.recommendation_notes.trim() || undefined,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['plan', plan.id], updated);
      queryClient.invalidateQueries({ queryKey: ['plans'] });
      onClose();
    },
    onError: (error) => setFormError(errorMessage(error)),
  });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    mutation.mutate(values);
  });

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalKeyboard}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleBlock}>
                <Text style={styles.modalTitle}>EDO decision</Text>
                <Text style={styles.modalSubtitle}>{plan.business_name}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close review"
                onPress={onClose}
                style={styles.iconButton}
              >
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.modalContent}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.blockLabel}>Decision</Text>
              <View style={styles.reviewStatusRow}>
                {(['recommended', 'approved', 'rejected'] as const).map((status) => {
                  const selected = selectedStatus === status;

                  return (
                    <Pressable
                      key={status}
                      onPress={() => setValue('approval_status', status)}
                      style={[
                        styles.reviewStatusChip,
                        selected && styles.reviewStatusChipSelected,
                        status === 'rejected' && selected && styles.reviewRejected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.reviewStatusText,
                          selected && styles.reviewStatusTextSelected,
                        ]}
                      >
                        {statusTones[status].label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {errors.approval_status ? (
                <Text style={styles.errorText}>{errors.approval_status.message}</Text>
              ) : null}

              <Controller
                control={control}
                name="recommendation_notes"
                render={({ field: { value, onChange, onBlur }, fieldState }) => (
                  <TextField
                    label="Recommendation notes"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    multiline
                    placeholder="Why this decision? What should the business do next?"
                    error={fieldState.error?.message}
                    numberOfLines={4}
                  />
                )}
              />

              {formError ? <InfoBanner tone="error" message={formError} /> : null}

              <View style={styles.modalActions}>
                <Button
                  title="Cancel"
                  variant="outline"
                  onPress={onClose}
                  style={styles.flex}
                />
                <Button
                  title="Save decision"
                  onPress={onSubmit}
                  loading={mutation.isPending}
                  style={styles.flex}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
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
  pressed: { opacity: 0.7 },
  statusBanner: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: 4,
  },
  statusHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  statusLabel: { fontSize: 15, fontWeight: '800' },
  statusMeta: { fontSize: 12, color: colors.textMuted },
  statusNotes: { fontSize: 13, color: colors.text, lineHeight: 19, marginTop: 4 },
  helper: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },
  textBlock: { gap: 3 },
  blockLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  blockText: { fontSize: 13, color: colors.text, lineHeight: 20 },
  emptyText: { fontSize: 13, color: colors.textFaint },
  nestedCard: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  nestedTitle: { fontSize: 14, fontWeight: '800', color: colors.text, flexShrink: 1 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  totalRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  totalPill: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 2,
  },
  totalLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.primaryDark,
  },
  totalValue: { fontSize: 15, fontWeight: '800', color: colors.primaryDark },
  monthStrip: { flexDirection: 'row', gap: 6, paddingTop: spacing.xs },
  monthPill: {
    minWidth: 62,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    paddingVertical: 6,
    paddingHorizontal: 8,
    gap: 2,
  },
  monthPillLabel: { fontSize: 9, fontWeight: '800', color: colors.textFaint },
  monthPillValue: { fontSize: 11, fontWeight: '700', color: colors.text },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.overlay,
  },
  modalKeyboard: { maxHeight: '90%' },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg + 6,
    borderTopRightRadius: radius.lg + 6,
    paddingTop: spacing.lg,
    ...shadow.floating,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitleBlock: { flex: 1 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  modalSubtitle: { fontSize: 12, color: colors.textMuted },
  modalContent: { padding: spacing.lg, gap: spacing.md },
  reviewStatusRow: { flexDirection: 'row', gap: spacing.sm },
  reviewStatusChip: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  reviewStatusChipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  reviewRejected: { backgroundColor: colors.danger, borderColor: colors.danger },
  reviewStatusText: { fontSize: 12, fontWeight: '800', color: colors.textMuted },
  reviewStatusTextSelected: { color: colors.white },
  errorText: { fontSize: 12, color: colors.danger, fontWeight: '600' },
  modalActions: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
