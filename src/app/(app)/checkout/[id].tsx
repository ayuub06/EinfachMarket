import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OrderItem } from '@/components/OrderItem';
import { Button, EmptyState, Field, Loader } from '@/components/ui';
import { radius, spacing, type ThemeColors } from '@/constants/theme';
import { useListing } from '@/hooks/useListings';
import { useAgreedPrice, useCreateOrder } from '@/hooks/useOrders';
import { formatPrice } from '@/lib/config';
import { errorText, notify } from '@/lib/dialog';
import { PAYMENT_METHODS, SERVICE_FEE } from '@/lib/payments';
import type { PaymentMethod } from '@/lib/types';
import { useStyles, useTheme } from '@/providers/ThemeProvider';

export default function CheckoutScreen() {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();

  const { data: listing, isLoading } = useListing(id);
  const { data: agreedPrice } = useAgreedPrice(id);
  const createOrder = useCreateOrder();

  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [note, setNote] = useState('');

  if (isLoading) return <Loader />;
  if (!listing || listing.status !== 'active') {
    return (
      <EmptyState
        icon="alert-circle-outline"
        title="This item is no longer available"
        subtitle="It may have been sold or removed."
      />
    );
  }

  const listedPrice = Number(listing.price);
  const itemPrice = agreedPrice ?? listedPrice;
  const total = itemPrice + SERVICE_FEE;

  function placeOrder() {
    createOrder.mutate(
      { listingId: id, method, note },
      {
        onSuccess: (orderId) => router.replace(`/order/${orderId}`),
        onError: (e) => notify('Could not place the order', errorText(e)),
      },
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      <Stack.Screen options={{ title: 'Checkout' }} />

      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Your order</Text>
          <OrderItem
            title={listing.title}
            detail={`Sold by ${listing.seller?.full_name || 'a student'}`}
            images={listing.listing_images}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Payment method</Text>
          {PAYMENT_METHODS.map((option) => {
            const selected = method === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() =>
                  option.enabled
                    ? setMethod(option.value)
                    : notify(
                        'Coming soon',
                        'Online card payment is not available yet. You can pay the seller at the meet-up.',
                      )
                }
                style={[
                  styles.method,
                  selected && styles.methodSelected,
                  !option.enabled && { opacity: 0.6 },
                ]}
              >
                <View style={styles.methodIcon}>
                  <Ionicons name={option.icon} size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.methodTitleRow}>
                    <Text style={styles.methodLabel}>{option.label}</Text>
                    {!option.enabled ? (
                      <View style={styles.soonBadge}>
                        <Text style={styles.soonText}>SOON</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.methodDescription}>{option.description}</Text>
                </View>
                <Ionicons
                  name={selected ? 'radio-button-on' : 'radio-button-off'}
                  size={22}
                  color={selected ? colors.primary : colors.border}
                />
              </Pressable>
            );
          })}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Meet-up</Text>
          <Field
            label="Where and when would you like to meet? (optional)"
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={300}
            placeholder="Example: library entrance, tomorrow after 2 pm"
          />
          <View style={styles.tip}>
            <Ionicons name="shield-checkmark-outline" size={18} color={colors.success} />
            <Text style={styles.tipText}>
              Meet in a public place on campus and check the item before you pay.
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Summary</Text>
          <View style={styles.line}>
            <Text style={styles.lineLabel}>Listed price</Text>
            <Text
              style={[
                styles.lineValue,
                agreedPrice != null && { textDecorationLine: 'line-through', color: colors.muted },
              ]}
            >
              {formatPrice(listedPrice)}
            </Text>
          </View>
          {agreedPrice != null ? (
            <View style={styles.line}>
              <Text style={styles.lineLabel}>Agreed offer</Text>
              <Text style={[styles.lineValue, { color: colors.success }]}>
                {formatPrice(agreedPrice)}
              </Text>
            </View>
          ) : null}
          <View style={styles.line}>
            <Text style={styles.lineLabel}>Service fee</Text>
            <Text style={styles.lineValue}>{SERVICE_FEE === 0 ? 'Free' : formatPrice(SERVICE_FEE)}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.line}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatPrice(total)}</Text>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <View style={styles.bottomInner}>
          <View>
            <Text style={styles.bottomLabel}>Total</Text>
            <Text style={styles.bottomTotal}>{formatPrice(total)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Button
              title="Place order"
              icon="bag-check-outline"
              onPress={placeOrder}
              loading={createOrder.isPending}
            />
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    container: {
      padding: spacing.lg,
      gap: spacing.lg,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.md,
    },
    cardTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
    method: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: radius.lg,
      padding: spacing.md,
    },
    methodSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
    methodIcon: {
      width: 44,
      height: 44,
      borderRadius: radius.md,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    methodTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    methodLabel: { fontSize: 15, fontWeight: '700', color: colors.text },
    methodDescription: { fontSize: 13, color: colors.muted, lineHeight: 18 },
    soonBadge: {
      backgroundColor: colors.accent,
      borderRadius: radius.pill,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    soonText: { fontSize: 10, fontWeight: '800', color: '#0F172A' },
    tip: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
    tipText: { flex: 1, fontSize: 13, color: colors.muted, lineHeight: 18 },
    line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    lineLabel: { fontSize: 15, color: colors.muted },
    lineValue: { fontSize: 15, color: colors.text, fontWeight: '600' },
    divider: { height: 1, backgroundColor: colors.border },
    totalLabel: { fontSize: 17, fontWeight: '800', color: colors.text },
    totalValue: { fontSize: 20, fontWeight: '800', color: colors.primary },
    bottomBar: {
      backgroundColor: colors.card,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
    },
    bottomInner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.lg,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    bottomLabel: { fontSize: 12, color: colors.muted },
    bottomTotal: { fontSize: 18, fontWeight: '800', color: colors.text },
  });
