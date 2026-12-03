import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { homeRoute } from '@/lib/roles';
import { useAuth } from '@/providers/auth-provider';
import { colors } from '@/theme';

export default function IndexScreen() {
  const { status, user } = useAuth();

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (status === 'signedOut') {
    return <Redirect href="/login" />;
  }

  return <Redirect href={homeRoute(user?.role)} />;
}
