import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';

import { apiCreatePlan } from '@/api/plans';
import { Button } from '@/components/button';
import { Card, ErrorState, InfoBanner, Screen } from '@/components/layout';
import { FormField } from '@/components/text-field';
import { errorMessage } from '@/lib/errors';
import { useAuth } from '@/providers/auth-provider';
import { colors, spacing } from '@/theme';

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

const planHeaderSchema = z
  .object({
    business_name: z.string().min(1, 'Business name is required'),
    entrepreneur_name: z.string(),
    address_division: z.string(),
    main_product_service_summary: z.string(),
    plan_period_from: z.string(),
    plan_period_to: z.string(),
    telephone: z.string(),
    email: z.string(),
  })
  .refine(
    (values) => values.email === '' || /^\S+@\S+\.\S+$/.test(values.email),
    { path: ['email'], message: 'Enter a valid email address' },
  )
  .refine(
    (values) =>
      (values.plan_period_from === '' || isoDate.test(values.plan_period_from)) &&
      (values.plan_period_to === '' || isoDate.test(values.plan_period_to)),
    { path: ['plan_period_from'], message: 'Use YYYY-MM-DD' },
  )
  .refine(
    (values) =>
      values.plan_period_from === '' ||
      values.plan_period_to === '' ||
      values.plan_period_to >= values.plan_period_from,
    {
      path: ['plan_period_to'],
      message: 'End date must be on or after the start date',
    },
  );

type PlanHeaderValues = z.infer<typeof planHeaderSchema>;

export default function NewPlanScreen() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<PlanHeaderValues>({
    resolver: zodResolver(planHeaderSchema),
    defaultValues: {
      business_name: '',
      entrepreneur_name: '',
      address_division: '',
      main_product_service_summary: '',
      plan_period_from: '',
      plan_period_to: '',
      telephone: '',
      email: '',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: PlanHeaderValues) =>
      apiCreatePlan({
        business_name: values.business_name.trim(),
        entrepreneur_name: values.entrepreneur_name.trim(),
        address_division: values.address_division.trim(),
        main_product_service_summary: values.main_product_service_summary.trim(),
        telephone: values.telephone.trim(),
        email: values.email.trim(),
        plan_period_from: values.plan_period_from || null,
        plan_period_to: values.plan_period_to || null,
      }),
    onSuccess: (plan) => {
      queryClient.invalidateQueries({ queryKey: ['plans'] });
      router.replace(`/plans/edit/${plan.id}`);
    },
    onError: (error) => setFormError(errorMessage(error)),
  });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    mutation.mutate(values);
  });

  if (user?.role !== 'officer') {
    return (
      <Screen title="New plan" onBack={() => router.back()}>
        <ErrorState message="Only EDO officers can create marketing plans." />
      </Screen>
    );
  }

  return (
    <Screen
      title="New marketing plan"
      subtitle="Start with the header. The wizard saves each section separately."
      onBack={() => router.back()}
    >
      <Card>
        <Text style={styles.sectionLabel}>Header profile</Text>

        <FormField
          control={control}
          name="business_name"
          label="Business name *"
          placeholder="Ceylon Pure Agro Foods"
        />

        <FormField
          control={control}
          name="entrepreneur_name"
          label="Entrepreneur name"
          placeholder="K.A. Sunimal Perera"
        />

        <FormField
          control={control}
          name="address_division"
          label="Divisional secretariat"
          placeholder="Gampaha DS Division"
        />

        <FormField
          control={control}
          name="main_product_service_summary"
          label="Main product / service"
          placeholder="Organic dehydrated fruits and herbal teas"
          multiline
        />

        <View style={styles.row}>
          <View style={styles.half}>
            <FormField
              control={control}
              name="plan_period_from"
              label="Plan starts"
              placeholder="2027-01-01"
              autoCapitalize="none"
            />
          </View>
          <View style={styles.half}>
            <FormField
              control={control}
              name="plan_period_to"
              label="Plan ends"
              placeholder="2027-12-31"
              autoCapitalize="none"
            />
          </View>
        </View>

        <FormField
          control={control}
          name="telephone"
          label="Telephone"
          placeholder="077-1234567"
          keyboardType="phone-pad"
        />

        <FormField
          control={control}
          name="email"
          label="Email"
          placeholder="business@example.lk"
          autoCapitalize="none"
          keyboardType="email-address"
        />

        {formError ? <InfoBanner tone="error" message={formError} /> : null}

        <Button
          title="Create & open wizard"
          onPress={onSubmit}
          loading={isSubmitting || mutation.isPending}
          icon="arrow-forward-circle-outline"
        />
      </Card>

      <InfoBanner
        tone="info"
        message="After creating the header you can complete the 10 SEDD sections step by step. Each step has its own save button."
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
});
