import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

import { ApiError } from '@/api/client';
import { Button } from '@/components/button';
import { InfoBanner } from '@/components/layout';
import { FormField } from '@/components/text-field';
import { errorMessage } from '@/lib/errors';
import { homeRoute } from '@/lib/roles';
import { useAuth } from '@/providers/auth-provider';
import { colors, radius, spacing } from '@/theme';

const registerSchema = z
  .object({
    name: z.string().min(2, 'Your name is required'),
    organization_name: z.string(),
    email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
    password: z.string().min(8, 'Use at least 8 characters'),
    password_confirmation: z.string().min(8, 'Confirm your password'),
  })
  .refine((values) => values.password === values.password_confirmation, {
    path: ['password_confirmation'],
    message: 'Passwords do not match',
  });

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      organization_name: '',
      email: '',
      password: '',
      password_confirmation: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      const user = await signUp({
        name: values.name.trim(),
        email: values.email.trim(),
        organization_name: values.organization_name.trim() || undefined,
        password: values.password,
        password_confirmation: values.password_confirmation,
      });

      router.replace(homeRoute(user.role));
    } catch (error) {
      if (error instanceof ApiError) {
        const entries = Object.entries(error.errors);
        const first = entries[0];
        const fieldName = first?.[0];

        if (
          first &&
          fieldName &&
          ['name', 'email', 'password', 'password_confirmation'].includes(fieldName)
        ) {
          setError(fieldName as keyof RegisterValues, {
            message: first[1][0] ?? 'Invalid value',
          });
          return;
        }

        setFormError(error.firstFieldError ?? error.message);
        return;
      }

      setFormError(errorMessage(error));
    }
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerBlock}>
            <Text style={styles.title}>Create a company account</Text>
            <Text style={styles.subtitle}>
              Self-registration is for company management. EDO officer and sales rep
              accounts are provisioned by SEDD.
            </Text>
          </View>

          <View style={styles.card}>
            <FormField
              control={control}
              name="name"
              label="Your name"
              placeholder="Sunimal Perera"
              autoComplete="name"
            />

            <FormField
              control={control}
              name="organization_name"
              label="Organization (optional)"
              placeholder="Ceylon Pure Agro Foods"
            />

            <FormField
              control={control}
              name="email"
              label="Email"
              placeholder="you@company.lk"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
            />

            <FormField
              control={control}
              name="password"
              label="Password"
              placeholder="At least 8 characters"
              secureTextEntry
              autoComplete="new-password"
            />

            <FormField
              control={control}
              name="password_confirmation"
              label="Confirm password"
              placeholder="Repeat your password"
              secureTextEntry
              autoComplete="new-password"
            />

            {formError ? <InfoBanner tone="error" message={formError} /> : null}

            <Button
              title="Create account"
              onPress={onSubmit}
              loading={isSubmitting}
              icon="person-add-outline"
            />

            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace('/login')}
              style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
            >
              <Text style={styles.linkMuted}>Already have an account?</Text>
              <Text style={styles.link}>Sign in</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
  headerBlock: { gap: spacing.sm },
  title: { fontSize: 24, fontWeight: '900', color: colors.text },
  subtitle: { fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.md,
  },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingTop: spacing.xs,
  },
  linkMuted: { fontSize: 13, color: colors.textMuted },
  link: { fontSize: 13, fontWeight: '800', color: colors.primaryDark },
  pressed: { opacity: 0.7 },
});
