import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type FieldPath,
  type UseFormSetValue,
  type UseFormWatch,
} from 'react-hook-form';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { apiUpdatePlan } from '@/api/plans';
import type { PlanDocument, PlanPatch } from '@/api/types';
import { Button } from '@/components/button';
import { Badge } from '@/components/data';
import { Card, InfoBanner, Screen, SectionTitle } from '@/components/layout';
import { FormField, TextField } from '@/components/text-field';
import { errorMessage } from '@/lib/errors';
import { formatLKR, formatNumber } from '@/lib/math';
import { statusTones } from '@/lib/status';
import { colors, radius, spacing } from '@/theme';

import {
  WIZARD_STEPS,
  budgetTotals,
  buildStepPatch,
  monthlyRowTotal,
  toWizardValues,
  type WizardValues,
} from '@/features/plans/wizard-values';

export function PlanWizard({ plan }: { plan: PlanDocument }) {
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [savedStep, setSavedStep] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const {
    control,
    getValues,
    reset,
    setError,
    setValue,
    watch,
  } = useForm<WizardValues>({
    defaultValues: toWizardValues(plan),
  });

  useEffect(() => {
    reset(toWizardValues(plan));
    // Only a different plan should replace what the user has typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan.id, reset]);

  const goToStep = (next: number) => {
    setStep(next);
    setSavedStep(null);
    setSaveError(null);
  };

  const mutation = useMutation({
    mutationFn: (patch: PlanPatch) => apiUpdatePlan(plan.id, patch),
    onSuccess: (updated) => {
      queryClient.setQueryData(['plan', plan.id], updated);
      queryClient.invalidateQueries({ queryKey: ['plans'] });
      setSavedStep(step);
      setSaveError(null);
    },
    onError: (error) => setSaveError(errorMessage(error)),
  });

  const saveStep = () => {
    const values = getValues();

    if (step === 0) {
      if (!values.business_name.trim()) {
        setError('business_name', { message: 'Business name is required' });
        return;
      }

      if (
        values.plan_period_from &&
        values.plan_period_to &&
        values.plan_period_to < values.plan_period_from
      ) {
        setError('plan_period_to', {
          message: 'End date must be on or after the start date',
        });
        return;
      }
    }

    mutation.mutate(buildStepPatch(step, values));
  };

  const tone = statusTones[plan.approval_status];
  const lastStep = WIZARD_STEPS.length - 1;

  return (
    <Screen
      title="Plan wizard"
      subtitle={plan.business_name || 'Untitled plan'}
      onBack={() => router.back()}
      right={<Badge label={tone.label} tone={statusToneFor(plan.approval_status)} />}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.stepStrip}
      >
        {WIZARD_STEPS.map((wizardStep, index) => {
          const active = step === index;
          const complete = savedStep !== null && savedStep >= index;

          return (
            <Pressable
              key={wizardStep.title}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => goToStep(index)}
              style={({ pressed }) => [
                styles.stepChip,
                active && styles.stepChipActive,
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.stepNumber, active && styles.stepNumberActive]}>
                {complete && !active ? (
                  <Ionicons name="checkmark" size={12} color={colors.primaryDark} />
                ) : (
                  <Text style={[styles.stepNumberText, active && styles.stepNumberTextActive]}>
                    {index + 1}
                  </Text>
                )}
              </View>
              <Text style={[styles.stepChipText, active && styles.stepChipTextActive]}>
                {wizardStep.title}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.stepIntro}>
        <Text style={styles.stepTitle}>{WIZARD_STEPS[step].title}</Text>
        <Text style={styles.stepHint}>{WIZARD_STEPS[step].hint}</Text>
      </View>

      {step === 0 ? <HeaderStep control={control} /> : null}
      {step === 1 ? <MarketStep control={control} /> : null}
      {step === 2 ? <StrategyStep control={control} /> : null}
      {step === 3 ? <BudgetStep control={control} setValue={setValue} watch={watch} /> : null}
      {step === 4 ? <ActionStep control={control} setValue={setValue} watch={watch} /> : null}

      {savedStep === step ? (
        <InfoBanner tone="success" message="This step was saved to the server." />
      ) : null}

      {saveError ? <InfoBanner tone="error" message={saveError} /> : null}

      <Button
        title="Save this step"
        icon="save-outline"
        onPress={saveStep}
        loading={mutation.isPending}
      />

      <View style={styles.navRow}>
        <Button
          title="Back"
          variant="outline"
          disabled={step === 0 || mutation.isPending}
          onPress={() => goToStep(Math.max(0, step - 1))}
          style={styles.flex}
        />
        <Button
          title={step === lastStep ? 'Done' : 'Next step'}
          variant="outline"
          disabled={step === lastStep || mutation.isPending}
          onPress={() => goToStep(Math.min(lastStep, step + 1))}
          style={styles.flex}
        />
      </View>
    </Screen>
  );
}

function statusToneFor(status: PlanDocument['approval_status']) {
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

function HeaderStep({ control }: { control: Control<WizardValues> }) {
  return (
    <Card>
      <SectionTitle>Header profile</SectionTitle>

      <WizField control={control} name="business_name" label="Business name *" />
      <WizField control={control} name="entrepreneur_name" label="Entrepreneur name" />
      <WizField control={control} name="address_division" label="Divisional secretariat" />
      <WizField control={control} name="registered_number" label="Registered number" />

      <View style={styles.twoCol}>
        <View style={styles.flex}>
          <WizField
            control={control}
            name="plan_period_from"
            label="Plan starts"
            placeholder="2027-01-01"
          />
        </View>
        <View style={styles.flex}>
          <WizField
            control={control}
            name="plan_period_to"
            label="Plan ends"
            placeholder="2027-12-31"
          />
        </View>
      </View>

      <WizField
        control={control}
        name="telephone"
        label="Telephone"
        keyboardType="phone-pad"
      />
      <WizField control={control} name="email" label="Email" keyboardType="email-address" />
      <WizField
        control={control}
        name="main_product_service_summary"
        label="Main product / service"
        multiline
      />
    </Card>
  );
}

function MarketStep({ control }: { control: Control<WizardValues> }) {
  const profiles = useFieldArray({ control, name: 'target_customer_profiles' });
  const competitors = useFieldArray({ control, name: 'competitors' });
  const supplies = useFieldArray({ control, name: 'supply_capacities' });

  return (
    <>
      <Card>
        <SectionTitle>1–2. Purpose & products</SectionTitle>
        <WizField
          control={control}
          name="purpose_executive_summary"
          label="Purpose / executive summary"
          multiline
        />
        <WizField
          control={control}
          name="main_products_services"
          label="Main products & services"
          multiline
        />
        <WizField
          control={control}
          name="future_products_services"
          label="Future products & services"
          multiline
        />
      </Card>

      <Card>
        <SectionTitle>3. Target market & customers</SectionTitle>
        <WizField
          control={control}
          name="market_areas_current"
          label="Current market areas"
          multiline
        />
        <WizField
          control={control}
          name="market_areas_future"
          label="Future market areas"
          multiline
        />

        {profiles.fields.map((field, index) => (
          <NestedCard key={field.id} title={`Customer profile ${index + 1}`} onRemove={() => profiles.remove(index)}>
            <WizField
              control={control}
              name={fieldName(`target_customer_profiles.${index}.product_service`)}
              label="Product / service"
            />
            <WizField
              control={control}
              name={fieldName(`target_customer_profiles.${index}.targeted_area`)}
              label="Targeted area"
            />
            <WizField
              control={control}
              name={fieldName(`target_customer_profiles.${index}.goals_customers`)}
              label="Customer goals"
              multiline
            />
          </NestedCard>
        ))}

        <Button
          title="Add customer profile"
          variant="outline"
          icon="add"
          onPress={() =>
            profiles.append({ product_service: '', targeted_area: '', goals_customers: '' })
          }
        />
      </Card>

      <Card>
        <SectionTitle>4. Competitors</SectionTitle>

        {competitors.fields.map((field, index) => (
          <NestedCard key={field.id} title={`Competitor ${index + 1}`} onRemove={() => competitors.remove(index)}>
            <WizField
              control={control}
              name={fieldName(`competitors.${index}.name`)}
              label="Name"
            />
            <WizField
              control={control}
              name={fieldName(`competitors.${index}.active_area`)}
              label="Active area"
            />
            <WizField
              control={control}
              name={fieldName(`competitors.${index}.key_strengths`)}
              label="Key strengths"
              multiline
            />
            <WizField
              control={control}
              name={fieldName(`competitors.${index}.weaknesses_opportunities`)}
              label="Weaknesses / opportunities"
              multiline
            />
          </NestedCard>
        ))}

        <Button
          title="Add competitor"
          variant="outline"
          icon="add"
          onPress={() =>
            competitors.append({
              name: '',
              active_area: '',
              key_strengths: '',
              weaknesses_opportunities: '',
            })
          }
        />
      </Card>

      <Card>
        <SectionTitle>4b. Supply capacity</SectionTitle>

        {supplies.fields.map((field, index) => (
          <NestedCard key={field.id} title={`Capacity ${index + 1}`} onRemove={() => supplies.remove(index)}>
            <WizField
              control={control}
              name={fieldName(`supply_capacities.${index}.product_service`)}
              label="Product / service"
            />
            <WizField
              control={control}
              name={fieldName(`supply_capacities.${index}.demand_nature`)}
              label="Demand nature"
            />
            <WizField
              control={control}
              name={fieldName(`supply_capacities.${index}.monthly_capacity`)}
              label="Monthly capacity"
            />
            <WizField
              control={control}
              name={fieldName(`supply_capacities.${index}.annual_capacity`)}
              label="Annual capacity"
            />
          </NestedCard>
        ))}

        <Button
          title="Add capacity row"
          variant="outline"
          icon="add"
          onPress={() =>
            supplies.append({
              product_service: '',
              demand_nature: 'Medium',
              monthly_capacity: '',
              annual_capacity: '',
            })
          }
        />
      </Card>
    </>
  );
}

function StrategyStep({ control }: { control: Control<WizardValues> }) {
  const strategyFields = useFieldArray({ control, name: 'strategies_4ps' });
  const sevenPs = useWatchArray(control, 'competitive_7ps');

  return (
    <>
      <Card>
        <SectionTitle>5. Competitive 7 Ps</SectionTitle>

        {sevenPs.map((row, index) => (
          <NestedCard key={`${row.factor}-${index}`} title={row.factor || `Factor ${index + 1}`}>
            <WizField
              control={control}
              name={fieldName(`competitive_7ps.${index}.our_business`)}
              label="Our business"
              multiline
            />
            <WizField
              control={control}
              name={fieldName(`competitive_7ps.${index}.competitor_01`)}
              label="Competitor 01"
              multiline
            />
            <WizField
              control={control}
              name={fieldName(`competitive_7ps.${index}.competitor_02`)}
              label="Competitor 02"
              multiline
            />
          </NestedCard>
        ))}
      </Card>

      <Card>
        <SectionTitle>6. SWOT analysis</SectionTitle>
        <WizField control={control} name="swot_strengths" label="Strengths" multiline />
        <WizField control={control} name="swot_weaknesses" label="Weaknesses" multiline />
        <WizField control={control} name="swot_opportunities" label="Opportunities" multiline />
        <WizField control={control} name="swot_threats" label="Threats" multiline />
      </Card>

      <Card>
        <SectionTitle>7. 4 Ps strategies</SectionTitle>

        {strategyFields.fields.map((field, index) => (
          <NestedCard
            key={field.id}
            title={`Strategy ${index + 1}`}
            onRemove={() => strategyFields.remove(index)}
          >
            <WizField
              control={control}
              name={fieldName(`strategies_4ps.${index}.product`)}
              label="Product"
              multiline
            />
            <WizField
              control={control}
              name={fieldName(`strategies_4ps.${index}.price`)}
              label="Price"
              multiline
            />
            <WizField
              control={control}
              name={fieldName(`strategies_4ps.${index}.place`)}
              label="Place"
              multiline
            />
            <WizField
              control={control}
              name={fieldName(`strategies_4ps.${index}.promotion`)}
              label="Promotion"
              multiline
            />
          </NestedCard>
        ))}

        <Button
          title="Add strategy"
          variant="outline"
          icon="add"
          onPress={() =>
            strategyFields.append({ product: '', price: '', place: '', promotion: '' })
          }
        />
      </Card>
    </>
  );
}

function BudgetStep({
  control,
  setValue,
  watch,
}: {
  control: Control<WizardValues>;
  setValue: UseFormSetValue<WizardValues>;
  watch: UseFormWatch<WizardValues>;
}) {
  const budgetFields = useFieldArray({ control, name: 'marketing_expense_budget' });
  const monthlyFields = useFieldArray({ control, name: 'sales_forecast_monthly' });
  const longtermFields = useFieldArray({ control, name: 'sales_forecast_longterm' });

  const budgetRows = watch('marketing_expense_budget') ?? [];
  const monthlyRows = watch('sales_forecast_monthly') ?? [];
  const totals = budgetTotals(budgetRows);

  return (
    <>
      <Card>
        <SectionTitle>8. Marketing expense budget</SectionTitle>

        <View style={styles.totalRow}>
          <TotalPill label="Existing" value={totals.existing} />
          <TotalPill label="Year 1" value={totals.year1} />
          <TotalPill label="Year 2" value={totals.year2} />
          <TotalPill label="Year 3" value={totals.year3} />
        </View>

        {budgetFields.fields.map((field, index) => (
          <NestedCard
            key={field.id}
            title={`Budget row ${index + 1}`}
            onRemove={() => budgetFields.remove(index)}
          >
            <WizField
              control={control}
              name={fieldName(`marketing_expense_budget.${index}.item`)}
              label="Item"
            />
            <View style={styles.twoCol}>
              <View style={styles.flex}>
                <WizField
                  control={control}
                  name={fieldName(`marketing_expense_budget.${index}.existing_year`)}
                  label="Existing year"
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.flex}>
                <WizField
                  control={control}
                  name={fieldName(`marketing_expense_budget.${index}.proposed_year1`)}
                  label="Proposed year 1"
                  keyboardType="numeric"
                />
              </View>
            </View>
            <View style={styles.twoCol}>
              <View style={styles.flex}>
                <WizField
                  control={control}
                  name={fieldName(`marketing_expense_budget.${index}.proposed_year2`)}
                  label="Proposed year 2"
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.flex}>
                <WizField
                  control={control}
                  name={fieldName(`marketing_expense_budget.${index}.proposed_year3`)}
                  label="Proposed year 3"
                  keyboardType="numeric"
                />
              </View>
            </View>
          </NestedCard>
        ))}

        <Button
          title="Add budget row"
          variant="outline"
          icon="add"
          onPress={() =>
            budgetFields.append({
              item: '',
              existing_year: '0',
              proposed_year1: '0',
              proposed_year2: '0',
              proposed_year3: '0',
            })
          }
        />
      </Card>

      <Card>
        <SectionTitle>9.1 Monthly sales forecast</SectionTitle>

        {monthlyFields.fields.map((field, index) => (
          <NestedCard
            key={field.id}
            title={`Forecast row ${index + 1}`}
            onRemove={() => monthlyFields.remove(index)}
          >
            <WizField
              control={control}
              name={fieldName(`sales_forecast_monthly.${index}.product_service`)}
              label="Product / service"
            />

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.monthInputs}>
                {Array.from({ length: 12 }, (_, monthIndex) => {
                  const month = monthIndex + 1;

                  return (
                    <View key={month} style={styles.monthInputCell}>
                      <Text style={styles.monthInputLabel}>M{month}</Text>
                      <Controller
                        control={control}
                        name={fieldName(`sales_forecast_monthly.${index}.m${month}`)}
                        render={({ field: { value, onChange, onBlur } }) => (
                          <TextField
                            value={typeof value === 'string' ? value : ''}
                            onChangeText={onChange}
                            onBlur={onBlur}
                            keyboardType="numeric"
                            style={styles.monthInput}
                          />
                        )}
                      />
                    </View>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.totalLine}>
              <Text style={styles.totalLineLabel}>Row total</Text>
              <Text style={styles.totalLineValue}>
                {formatLKR(monthlyRowTotal(monthlyRows[index] ?? emptyMonthlyRow()))}
              </Text>
            </View>
          </NestedCard>
        ))}

        <Button
          title="Add forecast row"
          variant="outline"
          icon="add"
          onPress={() =>
            monthlyFields.append({
              product_service: '',
              ...emptyMonthlyRow(),
            })
          }
        />
      </Card>

      <Card>
        <SectionTitle>9.2 Long-term forecast</SectionTitle>

        {longtermFields.fields.map((field, index) => (
          <NestedCard
            key={field.id}
            title={`Long-term row ${index + 1}`}
            onRemove={() => longtermFields.remove(index)}
          >
            <WizField
              control={control}
              name={fieldName(`sales_forecast_longterm.${index}.product_service`)}
              label="Product / service"
            />
            <View style={styles.twoCol}>
              <View style={styles.flex}>
                <WizField
                  control={control}
                  name={fieldName(`sales_forecast_longterm.${index}.base_year`)}
                  label="Base year"
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.flex}>
                <WizField
                  control={control}
                  name={fieldName(`sales_forecast_longterm.${index}.proposed_year1`)}
                  label="Proposed year 1"
                  keyboardType="numeric"
                />
              </View>
            </View>
            <View style={styles.twoCol}>
              <View style={styles.flex}>
                <WizField
                  control={control}
                  name={fieldName(`sales_forecast_longterm.${index}.proposed_year2`)}
                  label="Proposed year 2"
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.flex}>
                <WizField
                  control={control}
                  name={fieldName(`sales_forecast_longterm.${index}.proposed_year3`)}
                  label="Proposed year 3"
                  keyboardType="numeric"
                />
              </View>
            </View>
          </NestedCard>
        ))}

        <Button
          title="Add long-term row"
          variant="outline"
          icon="add"
          onPress={() =>
            longtermFields.append({
              product_service: '',
              base_year: '0',
              proposed_year1: '0',
              proposed_year2: '0',
              proposed_year3: '0',
            })
          }
        />
      </Card>
    </>
  );
}

function ActionStep({
  control,
  setValue,
  watch,
}: {
  control: Control<WizardValues>;
  setValue: UseFormSetValue<WizardValues>;
  watch: UseFormWatch<WizardValues>;
}) {
  const actionFields = useFieldArray({ control, name: 'action_plans' });
  const actions = watch('action_plans') ?? [];
  const statuses = ['Pending', 'In Progress', 'Completed'];

  return (
    <Card>
      <SectionTitle>10. Action plan & monitoring</SectionTitle>

      {actionFields.fields.map((field, index) => (
        <NestedCard
          key={field.id}
          title={`Action ${index + 1}`}
          onRemove={() => actionFields.remove(index)}
        >
          <WizField
            control={control}
            name={fieldName(`action_plans.${index}.task`)}
            label="Task"
            multiline
          />
          <WizField
            control={control}
            name={fieldName(`action_plans.${index}.responsible_person`)}
            label="Responsible person"
          />
          <WizField
            control={control}
            name={fieldName(`action_plans.${index}.time_frame`)}
            label="Time frame"
          />

          <View style={styles.statusRow}>
            {statuses.map((status) => {
              const selected = (actions[index]?.status ?? 'Pending') === status;

              return (
                <Pressable
                  key={status}
                  onPress={() =>
                    setValue(fieldName(`action_plans.${index}.status`), status, {
                      shouldDirty: true,
                    })
                  }
                  style={[styles.statusChip, selected && styles.statusChipSelected]}
                >
                  <Text
                    style={[styles.statusChipText, selected && styles.statusChipTextSelected]}
                  >
                    {status}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </NestedCard>
      ))}

      <Button
        title="Add action"
        variant="outline"
        icon="add"
        onPress={() =>
          actionFields.append({
            task: '',
            responsible_person: '',
            time_frame: '',
            status: 'Pending',
          })
        }
      />
    </Card>
  );
}

function WizField({
  control,
  name,
  label,
  multiline,
  placeholder,
  keyboardType,
}: {
  control: Control<WizardValues>;
  name: string;
  label: string;
  multiline?: boolean;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'phone-pad' | 'email-address';
}) {
  return (
    <FormField
      control={control}
      name={name as FieldPath<WizardValues>}
      label={label}
      multiline={multiline}
      placeholder={placeholder}
      keyboardType={keyboardType}
    />
  );
}

function fieldName(name: string): FieldPath<WizardValues> {
  return name as FieldPath<WizardValues>;
}

function useWatchArray(
  control: Control<WizardValues>,
  name: 'competitive_7ps',
): WizardValues['competitive_7ps'] {
  const values = useWatch({ control, name });
  return values ?? [];
}

function NestedCard({
  title,
  onRemove,
  children,
}: {
  title: string;
  onRemove?: () => void;
  children: ReactNode;
}) {
  return (
    <View style={styles.nestedCard}>
      <View style={styles.nestedHeader}>
        <Text style={styles.nestedTitle}>{title}</Text>
        {onRemove ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${title}`}
            onPress={onRemove}
            style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}
          >
            <Ionicons name="trash-outline" size={14} color={colors.danger} />
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function TotalPill({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.totalPill}>
      <Text style={styles.totalPillLabel}>{label}</Text>
      <Text style={styles.totalPillValue}>{formatNumber(value)}</Text>
    </View>
  );
}

function emptyMonthlyRow(): Omit<WizardValues['sales_forecast_monthly'][number], 'product_service'> {
  return {
    m1: '0',
    m2: '0',
    m3: '0',
    m4: '0',
    m5: '0',
    m6: '0',
    m7: '0',
    m8: '0',
    m9: '0',
    m10: '0',
    m11: '0',
    m12: '0',
  };
}

const styles = StyleSheet.create({
  stepStrip: { gap: spacing.sm, paddingVertical: 2 },
  stepChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  stepChipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  stepNumber: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  stepNumberActive: { backgroundColor: colors.surface },
  stepNumberText: { fontSize: 10, fontWeight: '800', color: colors.textMuted },
  stepNumberTextActive: { color: colors.primaryDark },
  stepChipText: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  stepChipTextActive: { color: colors.primaryDark },
  stepIntro: { gap: 2, marginTop: spacing.xs },
  stepTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  stepHint: { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  nestedCard: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  nestedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  nestedTitle: { flex: 1, fontSize: 13, fontWeight: '800', color: colors.text },
  removeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.dangerSoft,
  },
  twoCol: { flexDirection: 'row', gap: spacing.md },
  totalRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  totalPill: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 2,
  },
  totalPillLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.primaryDark,
  },
  totalPillValue: { fontSize: 15, fontWeight: '800', color: colors.primaryDark },
  monthInputs: { flexDirection: 'row', gap: 6, paddingVertical: 2 },
  monthInputCell: { width: 68, gap: 3 },
  monthInputLabel: { fontSize: 9, fontWeight: '800', color: colors.textMuted },
  monthInput: { minHeight: 38, paddingHorizontal: 6, fontSize: 12 },
  totalLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  totalLineLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
  totalLineValue: { fontSize: 13, fontWeight: '800', color: colors.primaryDark },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  statusChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  statusChipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  statusChipText: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
  statusChipTextSelected: { color: colors.white },
  navRow: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  errorText: { fontSize: 12, color: colors.danger, fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
