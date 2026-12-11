import { Stack, router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { OrderItem } from '@/components/OrderItem';
import { EmptyState, Loader } from '@/components/ui';
import { radius, spacing, type ThemeColors } from '@/constants/theme';
import { useOrders } from '@/hooks/useOrders';
import { formatPrice } from '@/lib/config';
import { ORDER_STATUS, orderStatusColor } from '@/lib/orders';
import { useAuth } from '@/providers/AuthProvider';
import { useStyles, useTheme } from '@/providers/ThemeProvider';

type Side = 'buying' | 'selling';

export default function OrdersScreen() {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const { userId } = useAuth();
  const { data: orders = [], isLoading, isRefetching, refetch } = useOrders();
  const [side, setSide] = useState<Side>('buying');

  if (isLoading) return <Loader />;

  const shown = orders.filter((o) => (side === 'buying' ? o.buyer_id === userId : o.seller_id === userId));

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'My orders' }} />

      <View style={styles.segment}>
        {(['buying', 'selling'] as Side[]).map((value) => {
          const selected = side === value;
          return (
            <Pressable
              key={value}
              onPress={() => setSide(value)}
              style={[styles.segmentItem, selected && styles.segmentItemSelected]}
            >
              <Text style={[styles.segmentText, selected && { color: colors.onPrimary }]}>
                {value === 'buying' ? 'Buying' : 'Selling'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        data={shown}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />
        }
        renderItem={({ item }) => {
          const color = orderStatusColor(item.status, colors);
          const other = side === 'buying' ? item.seller : item.buyer;
          return (
            <Pressable style={styles.card} onPress={() => router.push(`/order/${item.id}`)}>
              <OrderItem
                title={item.listing?.title ?? 'Listing removed'}
                detail={`${formatPrice(item.amount)} · ${other?.full_name || 'Student'}`}
                images={item.listing?.listing_images}
                right={
                  <View style={[styles.pill, { borderColor: color }]}>
                    <Text style={[styles.pillText, { color }]}>{ORDER_STATUS[item.status].label}</Text>
                  </View>
                }
              />
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="bag-outline"
            title={side === 'buying' ? 'No purchases yet' : 'No sales yet'}
            subtitle={
              side === 'buying'
                ? 'Tap "Buy now" on a listing to request an item.'
                : 'Requests from buyers will appear here.'
            }
          />
        }
      />
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    segment: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderRadius: radius.md,
      padding: 4,
      gap: 4,
      margin: spacing.lg,
      marginBottom: 0,
      width: '100%',
      maxWidth: 720 - spacing.lg * 2,
      alignSelf: 'center',
    },
    segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.sm },
    segmentItemSelected: { backgroundColor: colors.primary },
    segmentText: { fontSize: 14, fontWeight: '700', color: colors.muted },
    list: {
      padding: spacing.lg,
      gap: spacing.md,
      flexGrow: 1,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.md },
    pill: {
      borderWidth: 1.5,
      borderRadius: radius.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    pillText: { fontSize: 12, fontWeight: '700' },
  });
