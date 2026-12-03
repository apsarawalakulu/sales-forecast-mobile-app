import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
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

import { apiResetPassword } from '@/api/auth';
import { ApiError } from '@/api/client';
import { Button } from '@/components/button';
import { InfoBanner } from '@/components/layout';
import { FormField } from '@/components/text-field';
import { errorMessage } from '@/lib/errors';
import { colors, radius, spacing } from '@/theme';

const resetSchema = z
  .object({
    email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
    code: z
      .string()
      .min(6, 'Enter the 6-digit code')
      .max(6, 'The code is 6 digits')
      .regex(/^\d{6}$/, 'The code is 6 digits'),
    password: z.string().min(8, 'Use at least 8 characters'),
    password_confirmation: z.string().min(8, 'Confirm your password'),
  })
  .refine((values) => values.password === values.password_confirmation, {
    path: ['password_confirmation'],
    message: 'Passwords do not match',
  });

type ResetValues = z.infer<typeof resetSchema>;

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: {
      email: typeof params.email === 'string' ? params.email : '',
      code: '',
      password: '',
      password_confirmation: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      await apiResetPassword({
        email: values.email,
        code: values.code,
        password: values.password,
        password_confirmation: values.password_confirmation,
      });
      setDone(true);
    } catch (error) {
      if (error instanceof ApiError) {
        const entries = Object.entries(error.errors);
        const fieldName = entries[0]?.[0];

        if (
          fieldName &&
          ['email', 'code', 'password', 'password_confirmation'].includes(fieldName)
        ) {
          setError(fieldName as keyof ResetValues, {
            message: entries[0][1][0] ?? 'Invalid value',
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
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/login')}
            style={({ pressed }) => [styles.backRow, pressed && styles.pressed]}
          >
            <Text style={styles.backText}>← Back to sign in</Text>
          </Pressable>

          <View style={styles.headerBlock}>
            <Text style={styles.title}>Reset password</Text>
            <Text style={styles.subtitle}>
              Enter the 6-digit code from your email and choose a new password.
            </Text>
          </View>

          <View style={styles.card}>
            {done ? (
              <>
                <InfoBanner
                  tone="success"
                  message="Your password has been reset. Sign in with your new password."
                />
                <Button
                  title="Back to sign in"
                  icon="log-in-outline"
                  onPress={() => router.replace('/login')}
                />
              </>
            ) : (
              <>
                <FormField
                  control={control}
                  name="email"
                  label="Email"
                  placeholder="you@example.com"
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                />

                <FormField
                  control={control}
                  name="code"
                  label="Reset code"
                  placeholder="123456"
                  keyboardType="number-pad"
                  autoComplete="one-time-code"
                  textContentType="oneTimeCode"
                  maxLength={6}
                />

                <FormField
                  control={control}
                  name="password"
                  label="New password"
                  placeholder="At least 8 characters"
                  secureTextEntry
                  autoComplete="new-password"
                />

                <FormField
                  control={control}
                  name="password_confirmation"
                  label="Confirm new password"
                  placeholder="Repeat your new password"
                  secureTextEntry
                  autoComplete="new-password"
                />

                {formError ? <InfoBanner tone="error" message={formError} /> : null}

                <Button
                  title="Reset password"
                  onPress={onSubmit}
                  loading={isSubmitting}
                  icon="lock-closed-outline"
                />
              </>
            )}

            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.replace({
                  pathname: '/forgot-password',
                })
              }
              style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
            >
              <Text style={styles.linkMuted}>Need a new code?</Text>
              <Text style={styles.link}>Resend</Text>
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
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
  backRow: { alignSelf: 'flex-start', paddingVertical: spacing.xs },
  backText: { fontSize: 13, fontWeight: '700', color: colors.primaryDark },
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
