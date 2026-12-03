import { Ionicons } from '@expo/vector-icons';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { ActivityIndicator, View } from 'react-native';

import { canSeePlans, canSeeSales } from '@/lib/roles';
import { useAuth } from '@/providers/auth-provider';
import { colors } from '@/theme';

export default function AppTabsLayout() {
  const { status, user } = useAuth();
  const role = user?.role;

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (status === 'signedOut' || !user) {
    return <Redirect href="/login" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 62,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700' },
      }}
    >
      <Tabs.Screen
        name="plans"
        options={{
          title: 'Plans',
          href: canSeePlans(role) ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="document-text-outline" size={size} color={typeof color === 'string' ? color : colors.textFaint} />
          ),
        }}
      />

      <Tabs.Screen
        name="goals"
        options={{
          title: role === 'rep' ? 'My Target' : 'Goals',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="trending-up-outline" size={size} color={typeof color === 'string' ? color : colors.textFaint} />
          ),
        }}
      />

      <Tabs.Screen
        name="sales"
        options={{
          title: role === 'rep' ? 'Log Sale' : 'Sales',
          href: canSeeSales(role) ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="cash-outline" size={size} color={typeof color === 'string' ? color : colors.textFaint} />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-circle-outline" size={size} color={typeof color === 'string' ? color : colors.textFaint} />
          ),
        }}
      />
    </Tabs>
  );
}
