import { Ionicons } from '@expo/vector-icons';
import { Stack, router } from 'expo-router';
import { useEffect } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { EmptyState, Loader, type IconName } from '@/components/ui';
import { spacing, type ThemeColors } from '@/constants/theme';
import { useMarkAllRead, useNotifications } from '@/hooks/useNotifications';
import { timeAgo } from '@/lib/time';
import type { AppNotification } from '@/lib/types';
import { useStyles, useTheme } from '@/providers/ThemeProvider';

function iconFor(notification: AppNotification): IconName {
  if (notification.link?.startsWith('/order/')) return 'bag-handle-outline';
  if (notification.title === 'Price drop') return 'trending-down-outline';
  return 'notifications-outline';
}

export default function NotificationsScreen() {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const { data = [], isLoading, isRefetching, refetch } = useNotifications();
  const markAllRead = useMarkAllRead();

  const unreadCount = data.filter((n) => !n.read_at).length;

  // Opening the screen counts as having seen them. The short delay lets the
  // user notice which ones were new before the dots disappear.
  useEffect(() => {
    if (unreadCount === 0) return;
    const timer = setTimeout(() => markAllRead.mutate(), 2500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unreadCount]);

  if (isLoading) return <Loader />;

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={data}
      keyExtractor={(item) => item.id}
      refreshControl={
        <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />
      }
      ListHeaderComponent={<Stack.Screen options={{ title: 'Notifications' }} />}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      renderItem={({ item }) => (
        <Pressable
          style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
          onPress={() => item.link && router.push(item.link as never)}
        >
          <View style={styles.icon}>
            <Ionicons name={iconFor(item)} size={20} color={colors.primary} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.title}>{item.title}</Text>
            {item.body ? (
              <Text style={styles.body} numberOfLines={2}>
                {item.body}
              </Text>
            ) : null}
            <Text style={styles.time}>{timeAgo(item.created_at)}</Text>
          </View>
          {!item.read_at ? <View style={styles.unreadDot} /> : null}
        </Pressable>
      )}
      ListEmptyComponent={
        <EmptyState
          icon="notifications-outline"
          title="Nothing new"
          subtitle="Order updates and price drops on your saved items will appear here."
        />
      }
    />
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: {
      flexGrow: 1,
      paddingVertical: spacing.sm,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    icon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: { fontSize: 15, fontWeight: '700', color: colors.text },
    body: { fontSize: 14, color: colors.muted, lineHeight: 19 },
    time: { fontSize: 12, color: colors.muted },
    unreadDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
    separator: { height: 1, backgroundColor: colors.border, marginLeft: 76 },
  });
