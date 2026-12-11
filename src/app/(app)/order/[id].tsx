import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { OrderItem } from '@/components/OrderItem';
import { Stars } from '@/components/Stars';
import { Avatar, Button, EmptyState, Field, Loader } from '@/components/ui';
import { radius, spacing, type ThemeColors } from '@/constants/theme';
import { openOrderConversation } from '@/hooks/useChat';
import { useOrder, useUpdateOrderStatus } from '@/hooks/useOrders';
import { useCreateReview, useMyReview } from '@/hooks/useReviews';
import { formatPrice } from '@/lib/config';
import { confirmAction, errorText, notify } from '@/lib/dialog';
import { ORDER_STATUS, orderStatusColor, orderStep } from '@/lib/orders';
import type { OrderStatus } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';
import { useStyles, useTheme } from '@/providers/ThemeProvider';

const STEPS = ['Requested', 'Accepted', 'Completed'];

export default function OrderScreen() {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();

  const { data: order, isLoading, error } = useOrder(id);
  const updateStatus = useUpdateOrderStatus(id);
  const { data: myReview } = useMyReview(order?.listing_id);
  const createReview = useCreateReview();

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [openingChat, setOpeningChat] = useState(false);

  if (isLoading) return <Loader />;
  if (error || !order || !userId) {
    return <EmptyState icon="alert-circle-outline" title="Order not found" />;
  }

  const isBuyer = order.buyer_id === userId;
  const other = isBuyer ? order.seller : order.buyer;
  const otherName = other?.full_name || 'Student';
  const status = ORDER_STATUS[order.status];
  const statusColor = orderStatusColor(order.status, colors);
  const step = orderStep(order.status);

  function change(next: OrderStatus) {
    updateStatus.mutate(next, {
      onError: (e) => notify('Could not update the order', errorText(e)),
    });
  }

  function confirmChange(next: OrderStatus, title: string, message: string, label: string) {
    confirmAction({
      title,
      message,
      confirmLabel: label,
      destructive: next === 'cancelled' || next === 'declined',
      onConfirm: () => change(next),
    });
  }

  async function openChat() {
    try {
      setOpeningChat(true);
      const conversationId = await openOrderConversation(order!, userId!);
      router.push(`/chat/${conversationId}`);
    } catch (e) {
      notify('Could not open chat', errorText(e));
    } finally {
      setOpeningChat(false);
    }
  }

  function submitReview() {
    if (rating === 0) {
      notify('Pick a rating', 'Tap a star to rate the seller.');
      return;
    }
    createReview.mutate(
      { sellerId: order!.seller_id, listingId: order!.listing_id, rating, comment },
      {
        onSuccess: () => notify('Thank you', 'Your review was posted.'),
        onError: (e) => notify('Could not post the review', errorText(e)),
      },
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Order' }} />

      <View style={[styles.statusCard, { borderColor: statusColor }]}>
        <View style={[styles.statusIcon, { backgroundColor: statusColor }]}>
          <Ionicons name={status.icon} size={24} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.statusLabel, { color: statusColor }]}>{status.label}</Text>
          <Text style={styles.statusText}>{isBuyer ? status.buyerText : status.sellerText}</Text>
        </View>
      </View>

      {step >= 0 ? (
        <View style={styles.steps}>
          {STEPS.map((label, i) => {
            const done = i <= step;
            return (
              <View key={label} style={styles.step}>
                <View style={styles.stepTrack}>
                  <View
                    style={[
                      styles.stepLine,
                      { backgroundColor: i === 0 ? 'transparent' : done ? colors.primary : colors.border },
                    ]}
                  />
                  <View style={[styles.stepDot, done && { backgroundColor: colors.primary }]}>
                    {done ? <Ionicons name="checkmark" size={12} color="#FFFFFF" /> : null}
                  </View>
                  <View
                    style={[
                      styles.stepLine,
                      {
                        backgroundColor:
                          i === STEPS.length - 1
                            ? 'transparent'
                            : i < step
                              ? colors.primary
                              : colors.border,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.stepLabel, done && { color: colors.text }]}>{label}</Text>
              </View>
            );
          })}
        </View>
      ) : null}

      <Pressable
        style={styles.card}
        onPress={() => order.listing && router.push(`/listing/${order.listing.id}`)}
      >
        <OrderItem
          title={order.listing?.title ?? 'Listing removed'}
          detail={isBuyer ? `Sold by ${otherName}` : `Requested by ${otherName}`}
          images={order.listing?.listing_images}
          right={<Ionicons name="chevron-forward" size={18} color={colors.muted} />}
        />
      </Pressable>

      <View style={styles.card}>
        <View style={styles.line}>
          <Text style={styles.lineLabel}>Total</Text>
          <Text style={styles.total}>{formatPrice(order.amount)}</Text>
        </View>
        <View style={styles.line}>
          <Text style={styles.lineLabel}>Payment</Text>
          <Text style={styles.lineValue}>
            {order.payment_method === 'cash' ? 'At meet-up' : 'Card'} ·{' '}
            {order.payment_status === 'paid' ? 'Paid' : 'Not paid yet'}
          </Text>
        </View>
        <View style={styles.line}>
          <Text style={styles.lineLabel}>Placed</Text>
          <Text style={styles.lineValue}>
            {new Date(order.created_at).toLocaleDateString(undefined, {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </Text>
        </View>
        {order.meetup_note ? (
          <View style={{ gap: 4 }}>
            <Text style={styles.lineLabel}>Meet-up note</Text>
            <Text style={styles.note}>{order.meetup_note}</Text>
          </View>
        ) : null}
      </View>

      <View style={[styles.card, styles.personRow]}>
        <Avatar name={otherName} size={46} />
        <View style={{ flex: 1 }}>
          <Text style={styles.personRole}>{isBuyer ? 'Seller' : 'Buyer'}</Text>
          <Text style={styles.personName}>{otherName}</Text>
        </View>
        <Button
          title="Chat"
          variant="outline"
          icon="chatbubble-ellipses-outline"
          onPress={openChat}
          loading={openingChat}
        />
      </View>

      {!isBuyer && order.status === 'pending' ? (
        <View style={styles.actions}>
          <Button
            title="Accept request"
            icon="checkmark-circle-outline"
            loading={updateStatus.isPending}
            onPress={() => change('accepted')}
          />
          <Button
            title="Decline"
            variant="outline"
            onPress={() =>
              confirmChange('declined', 'Decline this request?', 'The buyer will be told.', 'Decline')
            }
          />
        </View>
      ) : null}

      {isBuyer && order.status === 'accepted' ? (
        <View style={styles.actions}>
          <Button
            title="I received the item"
            icon="checkmark-done-outline"
            loading={updateStatus.isPending}
            onPress={() =>
              confirmAction({
                title: 'Confirm hand-over?',
                message: 'Only confirm once you have the item and have paid the seller.',
                confirmLabel: 'Confirm',
                onConfirm: () => change('completed'),
              })
            }
          />
        </View>
      ) : null}

      {(order.status === 'pending' && isBuyer) || order.status === 'accepted' ? (
        <Button
          title={order.status === 'pending' ? 'Cancel request' : 'Cancel order'}
          variant="ghost"
          onPress={() =>
            confirmChange('cancelled', 'Cancel this order?', 'This cannot be undone.', 'Cancel order')
          }
        />
      ) : null}

      {isBuyer && order.status === 'completed' ? (
        <View style={styles.card}>
          {myReview ? (
            <>
              <Text style={styles.cardTitle}>Your review</Text>
              <Stars rating={myReview.rating} size={22} />
              {myReview.comment ? <Text style={styles.note}>{myReview.comment}</Text> : null}
            </>
          ) : (
            <>
              <Text style={styles.cardTitle}>Rate {otherName}</Text>
              <Stars rating={rating} size={34} onChange={setRating} />
              <Field
                label="Comment (optional)"
                value={comment}
                onChangeText={setComment}
                multiline
                maxLength={500}
                placeholder="How did the sale go?"
              />
              <Button title="Post review" onPress={submitReview} loading={createReview.isPending} />
            </>
          )}
        </View>
      ) : null}
    </ScrollView>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    container: {
      padding: spacing.lg,
      gap: spacing.lg,
      paddingBottom: spacing.xxl,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    statusCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      padding: spacing.lg,
    },
    statusIcon: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: 'center',
      justifyContent: 'center',
    },
    statusLabel: { fontSize: 18, fontWeight: '800' },
    statusText: { fontSize: 14, color: colors.muted, lineHeight: 20 },
    steps: { flexDirection: 'row' },
    step: { flex: 1, alignItems: 'center', gap: 6 },
    stepTrack: { flexDirection: 'row', alignItems: 'center', width: '100%' },
    stepLine: { flex: 1, height: 3 },
    stepDot: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepLabel: { fontSize: 12, fontWeight: '600', color: colors.muted },
    card: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.md,
    },
    cardTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
    line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
    lineLabel: { fontSize: 14, color: colors.muted },
    lineValue: { fontSize: 14, color: colors.text, fontWeight: '600' },
    total: { fontSize: 20, fontWeight: '800', color: colors.primary },
    note: { fontSize: 15, color: colors.text, lineHeight: 21 },
    personRow: { flexDirection: 'row', alignItems: 'center' },
    personRole: { fontSize: 12, color: colors.muted },
    personName: { fontSize: 16, fontWeight: '700', color: colors.text },
    actions: { gap: spacing.md },
  });
