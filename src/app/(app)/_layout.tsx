import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Redirect, Stack, router } from 'expo-router';
import { useEffect, useState } from 'react';

import { Loader } from '@/components/ui';
import { useNotificationsRealtime } from '@/hooks/useNotifications';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';

const ONBOARDED_KEY = 'onboarded';

export default function AppLayout() {
  const { session, loading } = useAuth();
  const { colors } = useTheme();
  const [onboarded, setOnboarded] = useState<boolean | null>(null);

  // One live connection for the notification bell, shared by every screen.
  useNotificationsRealtime();

  // First launch shows the welcome slides; later launches go straight to sign-in.
  useEffect(() => {
    AsyncStorage.getItem(ONBOARDED_KEY)
      .then((value) => setOnboarded(value === '1'))
      .catch(() => setOnboarded(true));
  }, []);

  // Tapping a push notification opens the matching chat.
  useEffect(() => {
    if (!session) return;
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const conversationId = response.notification.request.content.data?.conversationId;
      if (typeof conversationId === 'string') router.push(`/chat/${conversationId}`);
    });
    return () => sub.remove();
  }, [session]);

  if (loading || (!session && onboarded === null)) return <Loader />;
  if (!session) return <Redirect href={onboarded ? '/sign-in' : '/welcome'} />;

  return (
    <Stack
      screenOptions={{
        headerBackTitle: 'Back',
        headerTintColor: colors.text,
        headerStyle: { backgroundColor: colors.card },
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="listing/[id]" options={{ title: '' }} />
      <Stack.Screen name="chat/[id]" options={{ title: 'Chat' }} />
    </Stack>
  );
}
