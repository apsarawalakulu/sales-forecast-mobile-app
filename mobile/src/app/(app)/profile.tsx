import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { apiDeleteAccount, apiDevices, apiRevokeDevice } from '@/api/auth';
import { API_BASE_URL } from '@/api/client';
import type { Device } from '@/api/types';
import { Button } from '@/components/button';
import { Badge } from '@/components/data';
import {
  Card,
  EmptyState,
  ErrorState,
  InfoBanner,
  LoadingState,
  Screen,
  SectionTitle,
} from '@/components/layout';
import { TextField } from '@/components/text-field';
import { errorMessage } from '@/lib/errors';
import { formatDateTime } from '@/lib/math';
import { roleTones } from '@/lib/status';
import { useAuth } from '@/providers/auth-provider';
import { colors, radius, spacing } from '@/theme';

export default function ProfileScreen() {
  const { user, signOut, clearSession } = useAuth();
  const queryClient = useQueryClient();
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const devicesQuery = useQuery({
    queryKey: ['devices'],
    queryFn: apiDevices,
  });

  const revokeMutation = useMutation({
    mutationFn: (device: Device) => apiRevokeDevice(device.id),
    onSuccess: async (_result, device) => {
      setRevokeError(null);
      await queryClient.invalidateQueries({ queryKey: ['devices'] });

      if (device.is_current) {
        await signOut();
      }
    },
    onError: () => setRevokeError('Could not revoke that device. Try again.'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => apiDeleteAccount(deletePassword),
    onSuccess: async () => {
      await clearSession();
    },
    onError: (error) => setDeleteError(errorMessage(error)),
  });

  const confirmRevoke = (device: Device) => {
    Alert.alert(
      device.is_current ? 'Revoke this device?' : `Revoke ${device.name}?`,
      device.is_current
        ? 'This is the device you are using now. You will be signed out immediately.'
        : 'That device will need to sign in again to use the app.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke',
          style: 'destructive',
          onPress: () => revokeMutation.mutate(device),
        },
      ],
    );
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
  };

  const roleTone = roleTones[user?.role ?? ''] ?? roleTones.officer;
  const badgeTone =
    user?.role === 'company' ? 'accent' : user?.role === 'rep' ? 'warning' : 'primary';

  return (
    <Screen
      title="Profile"
      subtitle="Account, sessions and demo environment"
      refreshing={devicesQuery.isRefetching}
      onRefresh={() => devicesQuery.refetch()}
    >
      <Card>
        <View style={styles.identity}>
          <View style={styles.avatar}>
            <Ionicons
              name={
                user?.role === 'officer'
                  ? 'shield-checkmark-outline'
                  : user?.role === 'company'
                    ? 'business-outline'
                    : 'person-outline'
              }
              size={26}
              color={colors.white}
            />
          </View>

          <View style={styles.identityText}>
            <Text style={styles.name}>{user?.name ?? 'Signed-in user'}</Text>
            <Text style={styles.email}>{user?.email ?? '—'}</Text>
            <Badge label={roleTone.label} tone={badgeTone} style={styles.roleBadge} />
          </View>
        </View>

        {user?.organization_name ? (
          <Text style={styles.organization}>{user.organization_name}</Text>
        ) : null}

        {user?.rep ? (
          <InfoBanner
            tone="info"
            message={`Linked sales rep profile: ${user.rep.name} (#${user.rep.id})`}
          />
        ) : null}

        <Button
          title={signingOut ? 'Signing out…' : 'Sign out'}
          variant="outline"
          icon="log-out-outline"
          loading={signingOut}
          onPress={handleSignOut}
        />
      </Card>

      <SectionTitle>Sessions & devices</SectionTitle>

      {devicesQuery.isPending ? <LoadingState label="Loading devices…" /> : null}

      {devicesQuery.isError ? (
        <ErrorState
          message="Could not load your devices."
          onRetry={() => devicesQuery.refetch()}
        />
      ) : null}

      {devicesQuery.data && devicesQuery.data.length === 0 ? (
        <EmptyState title="No active sessions" message="Sign in again to create one." />
      ) : null}

      {revokeError ? <InfoBanner tone="error" message={revokeError} /> : null}

      {devicesQuery.data?.map((device) => (
        <Card key={device.id}>
          <View style={styles.deviceHeader}>
            <View style={styles.deviceTitleBlock}>
              <Text style={styles.deviceName} numberOfLines={1}>
                {device.name}
              </Text>
              <Text style={styles.deviceMeta}>
                Created {formatDateTime(device.created_at)}
              </Text>
              <Text style={styles.deviceMeta}>
                Last used {formatDateTime(device.last_used_at)}
              </Text>
            </View>

            <View style={styles.deviceBadges}>
              {device.is_current ? <Badge label="This device" tone="success" /> : null}
              <Badge label={`${device.abilities.length} abilities`} tone="neutral" />
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Revoke ${device.name}`}
            disabled={revokeMutation.isPending}
            onPress={() => confirmRevoke(device)}
            style={({ pressed }) => [styles.revokeButton, pressed && styles.pressed]}
          >
            <Ionicons name="trash-outline" size={15} color={colors.danger} />
            <Text style={styles.revokeText}>
              {device.is_current ? 'Revoke & sign out' : 'Revoke device'}
            </Text>
          </Pressable>
        </Card>
      ))}

      <InfoBanner
        tone="info"
        message="Each login creates a 30-day personal access token scoped to your role. Revoking a token signs that device out without affecting the others."
      />

      <SectionTitle>Danger zone</SectionTitle>

      <Card>
        <Text style={styles.dangerTitle}>Delete account</Text>
        <Text style={styles.help}>
          Permanently delete your login and sign out everywhere. Historical plans,
          goals and sales stay in the system but are no longer linked to your
          account. This cannot be undone.
        </Text>

        {deleteOpen ? (
          <>
            <TextField
              label="Confirm your password"
              placeholder="Current password"
              secureTextEntry
              autoComplete="current-password"
              value={deletePassword}
              onChangeText={(value) => {
                setDeletePassword(value);
                setDeleteError(null);
              }}
            />

            {deleteError ? <InfoBanner tone="error" message={deleteError} /> : null}

            <Button
              title="Permanently delete account"
              variant="danger"
              icon="trash-outline"
              loading={deleteMutation.isPending}
              disabled={deletePassword.length === 0}
              onPress={() => deleteMutation.mutate()}
            />

            <Button
              title="Cancel"
              variant="ghost"
              onPress={() => {
                setDeleteOpen(false);
                setDeletePassword('');
                setDeleteError(null);
              }}
            />
          </>
        ) : (
          <Button
            title="Delete my account"
            variant="danger"
            icon="trash-outline"
            onPress={() => setDeleteOpen(true)}
          />
        )}
      </Card>

      {__DEV__ ? (
        <Card>
          <SectionTitle>Demo environment</SectionTitle>
          <Text style={styles.devLabel}>API base URL</Text>
          <Text style={styles.devValue} selectable>
            {API_BASE_URL}
          </Text>
          <Text style={styles.help}>
            Start Laravel with php artisan serve --host=0.0.0.0 --port=8000 so a
            physical phone on the same Wi-Fi can reach it.
          </Text>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  identityText: { flex: 1, gap: 2 },
  name: { fontSize: 18, fontWeight: '900', color: colors.text },
  email: { fontSize: 12, color: colors.textMuted },
  roleBadge: { marginTop: 4 },
  organization: { fontSize: 13, fontWeight: '700', color: colors.primaryDark },
  deviceHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  deviceTitleBlock: { flex: 1, gap: 2 },
  deviceName: { fontSize: 14, fontWeight: '800', color: colors.text },
  deviceMeta: { fontSize: 11, color: colors.textMuted },
  deviceBadges: { alignItems: 'flex-end', gap: 4 },
  revokeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  revokeText: { fontSize: 12, fontWeight: '800', color: colors.danger },
  devLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  devValue: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  help: { fontSize: 11, color: colors.textMuted, lineHeight: 16 },
  dangerTitle: { fontSize: 15, fontWeight: '800', color: colors.danger },
  pressed: { opacity: 0.7 },
});
