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

import { apiForgotPassword } from '@/api/auth';
import { ApiError } from '@/api/client';
import { Button } from '@/components/button';
import { InfoBanner } from '@/components/layout';
import { FormField } from '@/components/text-field';
import { errorMessage } from '@/lib/errors';
import { colors, radius, spacing } from '@/theme';

const forgotSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
});

type ForgotValues = z.infer<typeof forgotSchema>;

export default function ForgotPasswordScreen() {
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    getValues,
    setError,
    formState: { isSubmitting },
  } = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      await apiForgotPassword(values.email);
      setSent(true);
    } catch (error) {
      if (error instanceof ApiError && error.errors.email?.[0]) {
        setError('email', { message: error.errors.email[0] });
      } else {
        setFormError(errorMessage(error));
      }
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
            onPress={() => router.back()}
            style={({ pressed }) => [styles.backRow, pressed && styles.pressed]}
          >
            <Text style={styles.backText}>← Back to sign in</Text>
          </Pressable>

          <View style={styles.headerBlock}>
            <Text style={styles.title}>Forgot password</Text>
            <Text style={styles.subtitle}>
              Enter the email address you use for SEDD Sales Forecast. We will email
              you a 6-digit code to reset your password.
            </Text>
          </View>

          <View style={styles.card}>
            {sent ? (
              <>
                <InfoBanner
                  tone="success"
                  message="If that email is registered, a reset code is on its way. Check your inbox and spam folder."
                />
                <Button
                  title="I have a code"
                  icon="keypad-outline"
                  onPress={() =>
                    router.push({
                      pathname: '/reset-password',
                      params: { email: getValues('email').trim() },
                    })
                  }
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

                {formError ? <InfoBanner tone="error" message={formError} /> : null}

                <Button
                  title="Send reset code"
                  onPress={onSubmit}
                  loading={isSubmitting}
                  icon="mail-outline"
                />
              </>
            )}

            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace('/login')}
              style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
            >
              <Text style={styles.linkMuted}>Remembered it?</Text>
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
