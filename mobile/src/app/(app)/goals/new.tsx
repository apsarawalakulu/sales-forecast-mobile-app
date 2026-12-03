import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type FieldPath,
} from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';

import { apiCreateCompanyGoal, apiCreateGoal, apiListReps } from '@/api/goals';
import type { Rep } from '@/api/types';
import { Button } from '@/components/button';
import { Chip, Segmented } from '@/components/data';
import {
  Accordion,
  Card,
  ErrorState,
  InfoBanner,
  LoadingState,
  Screen,
  SectionTitle,
} from '@/components/layout';
import { FormField, TextField } from '@/components/text-field';
import { errorMessage } from '@/lib/errors';
import { evenSplit, formatLKR, toInteger } from '@/lib/math';
import { useAuth } from '@/providers/auth-provider';
import { colors, radius, spacing } from '@/theme';

type Mode = 'single' | 'cascade';

const yearField = z
  .string()
  .trim()
  .min(4, 'Year is required')
  .refine((value) => /^\d{4}$/.test(value), 'Use a 4-digit year')
  .refine((value) => Number(value) >= 2020 && Number(value) <= 2100, 'Use 2020–2100');

const currentYear = String(new Date().getFullYear());

export default function NewGoalScreen() {
  const { user } = useAuth();
  const [mode, setMode] = useState<Mode>('single');

  const repsQuery = useQuery({
    queryKey: ['reps'],
    queryFn: apiListReps,
    enabled: user?.role === 'company',
  });

  if (user?.role !== 'company') {
    return (
      <Screen title="New goal" onBack={() => router.back()}>
        <ErrorState message="Only company management can assign sales goals." />
      </Screen>
    );
  }

  return (
    <Screen
      title="New goal"
      subtitle="Assign a single rep target or cascade a company product plan"
      onBack={() => router.back()}
    >
      <Segmented
        options={[
          { value: 'single', label: 'Single rep' },
          { value: 'cascade', label: 'Company cascade' },
        ]}
        value={mode}
        onChange={setMode}
      />

      {repsQuery.isPending ? <LoadingState label="Loading sales reps…" /> : null}

      {repsQuery.isError ? (
        <ErrorState
          message="Could not load the sales reps."
          onRetry={() => repsQuery.refetch()}
        />
      ) : null}

      {repsQuery.data && repsQuery.data.length === 0 ? (
        <InfoBanner
          tone="warning"
          message="There are no sales reps yet. SEDD must provision a rep account before goals can be assigned."
        />
      ) : null}

      {repsQuery.data && repsQuery.data.length > 0 ? (
        mode === 'single' ? (
          <SingleGoalForm reps={repsQuery.data} />
        ) : (
          <CascadeGoalForm reps={repsQuery.data} />
        )
      ) : null}
    </Screen>
  );
}

const singleSchema = z.object({
  rep_id: z.number().int().positive('Select a sales rep'),
  title: z.string().trim().min(1, 'Give the goal a title').max(120),
  year: yearField,
  baseline_amount: z.string(),
  target_amount: z
    .string()
    .trim()
    .min(1, 'Annual target is required')
    .refine((value) => /^\d+$/.test(value) && Number(value) > 0, 'Enter a target above 0'),
});

type SingleValues = z.infer<typeof singleSchema>;

function SingleGoalForm({ reps }: { reps: Rep[] }) {
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<SingleValues>({
    resolver: zodResolver(singleSchema),
    defaultValues: {
      rep_id: reps[0]?.id ?? 0,
      title: '',
      year: currentYear,
      baseline_amount: '',
      target_amount: '',
    },
  });

  const selectedRepId = useWatch({ control, name: 'rep_id' });

  const createMutation = useMutation({
    mutationFn: (values: SingleValues) =>
      apiCreateGoal({
        rep_id: values.rep_id,
        title: values.title.trim(),
        year: toInteger(values.year),
        baseline_amount: toInteger(values.baseline_amount),
        target_amount: toInteger(values.target_amount),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      router.replace('/goals');
    },
    onError: (error) => setFormError(errorMessage(error)),
  });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    createMutation.mutate(values);
  });

  return (
    <>
      <Card>
        <SectionTitle>Sales rep</SectionTitle>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {reps.map((rep) => (
            <Chip
              key={rep.id}
              label={rep.name}
              selected={selectedRepId === rep.id}
              onPress={() => setValue('rep_id', rep.id, { shouldValidate: true })}
              icon="person-outline"
            />
          ))}
        </ScrollView>
      </Card>

      <Card>
        <SectionTitle>Annual target</SectionTitle>

        <FormField
          control={control}
          name="title"
          label="Goal title *"
          placeholder="2027 field sales target"
        />

        <View style={styles.twoCol}>
          <View style={styles.flex}>
            <FormField
              control={control}
              name="year"
              label="Year *"
              placeholder="2027"
              keyboardType="numeric"
            />
          </View>
          <View style={styles.flex}>
            <FormField
              control={control}
              name="baseline_amount"
              label="Baseline (LKR)"
              placeholder="0"
              keyboardType="numeric"
            />
          </View>
        </View>

        <FormField
          control={control}
          name="target_amount"
          label="Annual target (LKR) *"
          placeholder="1200000"
          keyboardType="numeric"
        />

        <InfoBanner
          tone="info"
          message="The annual target is split evenly across 12 months. You can fine-tune and lock months after creating the goal."
        />

        {formError ? <InfoBanner tone="error" message={formError} /> : null}

        <Button
          title="Create rep goal"
          icon="checkmark-circle-outline"
          loading={isSubmitting || createMutation.isPending}
          onPress={onSubmit}
        />
      </Card>
    </>
  );
}

const productSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(150),
  annual_target: z
    .string()
    .trim()
    .min(1, 'Annual target is required')
    .refine((value) => /^\d+$/.test(value) && Number(value) > 0, 'Enter a target above 0'),
  months: z.array(z.string()).length(12),
});

const cascadeSchema = z.object({
  company_title: z.string().trim().min(1, 'Company goal title is required').max(150),
  year: yearField,
  rep_ids: z.array(z.number().int().positive()),
  products: z.array(productSchema).min(1, 'Add at least one product'),
});

type CascadeValues = z.infer<typeof cascadeSchema>;

function blankProduct(): CascadeValues['products'][number] {
  return {
    name: '',
    annual_target: '',
    months: Array.from({ length: 12 }, () => ''),
  };
}

function CascadeGoalForm({ reps }: { reps: Rep[] }) {
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<CascadeValues>({
    resolver: zodResolver(cascadeSchema),
    defaultValues: {
      company_title: '',
      year: currentYear,
      rep_ids: [],
      products: [blankProduct()],
    },
  });

  const products = useFieldArray({ control, name: 'products' });
  const repIds = useWatch({ control, name: 'rep_ids' }) ?? [];
  const productValues = useWatch({ control, name: 'products' }) ?? [];

  const toggleRep = (repId: number) => {
    const next = repIds.includes(repId)
      ? repIds.filter((id) => id !== repId)
      : [...repIds, repId];

    setValue('rep_ids', next, { shouldValidate: true });
  };

  const createMutation = useMutation({
    mutationFn: (values: CascadeValues) =>
      apiCreateCompanyGoal({
        company_title: values.company_title.trim(),
        year: toInteger(values.year),
        rep_ids: values.rep_ids,
        products: values.products.map((product) => {
          const annualTarget = toInteger(product.annual_target);
          const customMonths = product.months.map((month) => toInteger(month));
          const hasCustomMonths = customMonths.some((value) => value > 0);
          const split = hasCustomMonths ? customMonths : evenSplit(annualTarget, 12);

          return {
            name: product.name.trim(),
            annual_target: annualTarget,
            months: split.reduce<Record<string, number>>((months, value, index) => {
              months[String(index + 1)] = value;
              return months;
            }, {}),
          };
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['goal'] });
      router.replace('/goals');
    },
    onError: (error) => setFormError(errorMessage(error)),
  });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);

    for (const product of values.products) {
      const annualTarget = toInteger(product.annual_target);
      const customMonths = product.months.map((month) => toInteger(month));
      const customSum = customMonths.reduce((sum, value) => sum + value, 0);
      const hasCustomMonths = customSum > 0;

      if (hasCustomMonths && customSum !== annualTarget) {
        setFormError(
          `The monthly split for "${product.name || 'product'}" adds up to ${formatLKR(
            customSum,
          )}, but its annual target is ${formatLKR(annualTarget)}.`,
        );
        return;
      }
    }

    createMutation.mutate(values);
  });

  return (
    <>
      <Card>
        <SectionTitle>Company goal</SectionTitle>

        <FormField
          control={control}
          name="company_title"
          label="Title *"
          placeholder="2027 company sales plan"
        />

        <FormField
          control={control}
          name="year"
          label="Year *"
          placeholder="2027"
          keyboardType="numeric"
        />
      </Card>

      <Card>
        <SectionTitle>Assign reps</SectionTitle>
        <Text style={styles.helper}>
          Each product target is split evenly across the selected reps. A rep sees
          their own slice on the My Target tab.
        </Text>

        <View style={styles.chipWrap}>
          {reps.map((rep) => (
            <Chip
              key={rep.id}
              label={rep.name}
              selected={repIds.includes(rep.id)}
              onPress={() => toggleRep(rep.id)}
              icon={repIds.includes(rep.id) ? 'checkmark' : 'person-outline'}
            />
          ))}
        </View>

        {repIds.length === 0 ? (
          <InfoBanner
            tone="warning"
            message="No reps selected. The company goal will be recorded, but no individual rep targets will be created."
          />
        ) : null}
      </Card>

      <SectionTitle>Products</SectionTitle>

      {products.fields.map((field, index) => (
        <ProductEditor
          key={field.id}
          control={control}
          index={index}
          title={productValues[index]?.name || `Product ${index + 1}`}
          target={productValues[index]?.annual_target ?? ''}
          onRemove={() => products.remove(index)}
        />
      ))}

      <Button
        title="Add product"
        variant="outline"
        icon="add"
        onPress={() => products.append(blankProduct())}
      />

      {formError ? <InfoBanner tone="error" message={formError} /> : null}

      <Button
        title="Create company goal"
        icon="git-branch-outline"
        loading={isSubmitting || createMutation.isPending}
        onPress={onSubmit}
      />
    </>
  );
}

function ProductEditor({
  control,
  index,
  title,
  target,
  onRemove,
}: {
  control: Control<CascadeValues>;
  index: number;
  title: string;
  target: string;
  onRemove: () => void;
}) {
  const parsedTarget = toInteger(target);

  return (
    <Accordion
      title={title}
      subtitle={parsedTarget > 0 ? formatLKR(parsedTarget) : 'Set the product target'}
      right={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${title}`}
          onPress={onRemove}
          hitSlop={8}
          style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}
        >
          <Ionicons name="trash-outline" size={15} color={colors.danger} />
        </Pressable>
      }
    >
      <FormField
        control={control}
        name={fieldName(`products.${index}.name`)}
        label="Product / service *"
        placeholder="Organic dehydrated fruit"
      />

      <FormField
        control={control}
        name={fieldName(`products.${index}.annual_target`)}
        label="Annual target (LKR) *"
        placeholder="2400000"
        keyboardType="numeric"
      />

      <Text style={styles.helper}>
        Optional monthly split. Leave blank to divide the annual target evenly across
        12 months. If you enter values they must add up to the annual target.
      </Text>

      <View style={styles.monthGrid}>
        {Array.from({ length: 12 }, (_, monthIndex) => {
          const month = monthIndex + 1;

          return (
            <View key={month} style={styles.monthCell}>
              <Text style={styles.monthLabel}>M{month}</Text>
              <Controller
                control={control}
                name={fieldName(`products.${index}.months.${monthIndex}`)}
                render={({ field: { value, onChange, onBlur }, fieldState }) => (
                  <TextField
                    value={typeof value === 'string' ? value : ''}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    keyboardType="numeric"
                    placeholder="—"
                    error={fieldState.error?.message}
                    style={styles.monthInput}
                  />
                )}
              />
            </View>
          );
        })}
      </View>
    </Accordion>
  );
}

function fieldName(name: string): FieldPath<CascadeValues> {
  return name as FieldPath<CascadeValues>;
}

const styles = StyleSheet.create({
  chipRow: { gap: spacing.sm, paddingVertical: 2 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  twoCol: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  helper: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },
  removeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.dangerSoft,
  },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  monthCell: { width: '23%', gap: 3 },
  monthLabel: { fontSize: 9, fontWeight: '800', color: colors.textMuted },
  monthInput: {
    minHeight: 38,
    paddingHorizontal: 6,
    fontSize: 12,
    borderRadius: radius.sm,
  },
  pressed: { opacity: 0.7 },
});
