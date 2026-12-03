import { Ionicons } from '@expo/vector-icons';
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

import { ApiError, API_BASE_URL } from '@/api/client';
import { Button } from '@/components/button';
import { Badge } from '@/components/data';
import { InfoBanner } from '@/components/layout';
import { FormField } from '@/components/text-field';
import { DEMO_ACCOUNTS, type DemoAccount } from '@/lib/constants';
import { errorMessage } from '@/lib/errors';
import { homeRoute } from '@/lib/roles';
import { useAuth } from '@/providers/auth-provider';
import { colors, radius, spacing } from '@/theme';

const loginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginValues = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const [demoBusy, setDemoBusy] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      const user = await signIn(values.email, values.password);
      router.replace(homeRoute(user.role));
    } catch (error) {
      if (error instanceof ApiError && error.errors.email?.[0]) {
        setError('email', { message: error.errors.email[0] });
      } else {
        setFormError(errorMessage(error));
      }
    }
  });

  const runDemoLogin = async (account: DemoAccount) => {
    setFormError(null);
    setDemoBusy(account.role);

    try {
      const user = await signIn(
        account.email,
        account.password,
        `Expo demo (${account.role})`,
      );
      router.replace(homeRoute(user.role));
    } catch (error) {
      setFormError(errorMessage(error));
    } finally {
      setDemoBusy(null);
    }
  };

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
          <View style={styles.brand}>
            <View style={styles.logo}>
              <Ionicons name="stats-chart" size={30} color={colors.white} />
            </View>
            <Text style={styles.title}>SEDD Sales Forecast</Text>
            <Text style={styles.subtitle}>
              Marketing plans, sales goals and live rep performance in one place.
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Sign in</Text>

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
              name="password"
              label="Password"
              placeholder="••••••••"
              secureTextEntry
              autoComplete="password"
              textContentType="password"
            />

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/forgot-password')}
              style={({ pressed }) => [styles.forgotRow, pressed && styles.pressed]}
            >
              <Text style={styles.link}>Forgot password?</Text>
            </Pressable>

            {formError ? <InfoBanner tone="error" message={formError} /> : null}

            <Button
              title="Sign in"
              onPress={onSubmit}
              loading={isSubmitting}
              icon="log-in-outline"
            />

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/register')}
              style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
            >
              <Text style={styles.linkMuted}>New company?</Text>
              <Text style={styles.link}>Create an account</Text>
            </Pressable>
          </View>

          {__DEV__ ? (
            <View style={styles.demoCard}>
              <View style={styles.demoHeader}>
                <Badge label="DEV ONLY" tone="warning" />
                <Text style={styles.demoTitle}>Quick Demo Login</Text>
              </View>
              <Text style={styles.demoHint}>
                One tap signs in with a seeded account. No typing during the demo.
              </Text>

              {DEMO_ACCOUNTS.map((account) => {
                const busy = demoBusy === account.role;

                return (
                  <Pressable
                    key={account.role}
                    accessibilityRole="button"
                    disabled={demoBusy !== null}
                    onPress={() => runDemoLogin(account)}
                    style={({ pressed }) => [
                      styles.demoRow,
                      pressed && styles.pressed,
                      demoBusy !== null && !busy && styles.demoRowDisabled,
                    ]}
                  >
                    <View style={styles.demoIcon}>
                      {busy ? (
                        <Ionicons name="sync" size={18} color={colors.primaryDark} />
                      ) : (
                        <Ionicons
                          name={
                            account.role === 'officer'
                              ? 'shield-checkmark-outline'
                              : account.role === 'company'
                                ? 'business-outline'
                                : 'person-outline'
                          }
                          size={18}
                          color={colors.primaryDark}
                        />
                      )}
                    </View>
                    <View style={styles.demoTextBlock}>
                      <Text style={styles.demoLabel}>{account.label}</Text>
                      <Text style={styles.demoEmail}>{account.email}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {__DEV__ ? (
            <Text style={styles.apiHint} selectable>
              API: {API_BASE_URL}
            </Text>
          ) : null}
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
  brand: { alignItems: 'center', gap: spacing.sm },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    marginBottom: spacing.xs,
  },
  title: { fontSize: 24, fontWeight: '900', color: colors.text },
  subtitle: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 320,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.md,
  },
  cardTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  forgotRow: { alignSelf: 'flex-end', paddingVertical: 2 },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingTop: spacing.xs,
  },
  linkMuted: { fontSize: 13, color: colors.textMuted },
  link: { fontSize: 13, fontWeight: '800', color: colors.primaryDark },
  demoCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  demoHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  demoTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  demoHint: { fontSize: 12, color: colors.textMuted, marginBottom: spacing.xs },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  demoRowDisabled: { opacity: 0.5 },
  demoIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  demoTextBlock: { flex: 1 },
  demoLabel: { fontSize: 13, fontWeight: '800', color: colors.primaryDark },
  demoEmail: { fontSize: 11, color: colors.textMuted },
  apiHint: {
    textAlign: 'center',
    fontSize: 10,
    color: colors.textFaint,
  },
  pressed: { opacity: 0.7 },
});
