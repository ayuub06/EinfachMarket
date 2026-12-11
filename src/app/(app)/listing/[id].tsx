import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stars } from '@/components/Stars';
import { Avatar, Button, EmptyState, Loader } from '@/components/ui';
import { radius, shadow, spacing, type ThemeColors } from '@/constants/theme';
import { getOrCreateConversation } from '@/hooks/useChat';
import {
  useFavoriteIds,
  useListing,
  useReportListing,
  useSetListingStatus,
  useToggleFavorite,
} from '@/hooks/useListings';
import { useAgreedPrice, useOpenOrderForListing } from '@/hooks/useOrders';
import { ratingSummary, useSellerReviews } from '@/hooks/useReviews';
import { CATEGORIES, CONDITIONS, formatPrice, labelFor } from '@/lib/config';
import { choose, confirmAction, errorText, notify } from '@/lib/dialog';
import { imageUrl } from '@/lib/supabase';
import { timeAgo } from '@/lib/time';
import { useAuth } from '@/providers/AuthProvider';
import { useStyles, useTheme } from '@/providers/ThemeProvider';

export default function ListingScreen() {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const photoScroll = useRef<ScrollView>(null);

  const { data: listing, isLoading, error } = useListing(id);
  const { data: favoriteIds = [] } = useFavoriteIds();
  const { data: openOrder } = useOpenOrderForListing(id);
  const { data: agreedPrice } = useAgreedPrice(id);
  const { data: sellerReviews } = useSellerReviews(listing?.seller_id);
  const toggleFavorite = useToggleFavorite();
  const setStatus = useSetListingStatus();
  const report = useReportListing();
  const [openingChat, setOpeningChat] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);

  // Keep photos a sensible size on wide screens (tablets, web).
  const width = Math.min(windowWidth, 560);
  const photoHeight = Math.min(width, windowHeight * 0.6);
  // A mouse cannot swipe, so wide screens and browsers get arrow buttons.
  const showArrows = Platform.OS === 'web' || windowWidth >= 768;

  if (isLoading) return <Loader />;
  if (error || !listing) {
    return (
      <EmptyState
        icon="alert-circle-outline"
        title="Listing not found"
        subtitle="It may have been removed."
      />
    );
  }

  const isMine = listing.seller_id === userId;
  const isFavorite = favoriteIds.includes(listing.id);
  const isSold = listing.status === 'sold';
  const isActive = listing.status === 'active';
  const sellerName = listing.seller?.full_name || 'Student';
  const photoCount = listing.listing_images.length;
  const { average, count } = ratingSummary(sellerReviews);

  function onPhotoScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    setPhotoIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  }

  function goToPhoto(index: number) {
    photoScroll.current?.scrollTo({ x: width * index, animated: true });
    setPhotoIndex(index);
  }

  async function messageSeller() {
    if (!listing || !userId) return;
    try {
      setOpeningChat(true);
      const conversationId = await getOrCreateConversation(listing, userId);
      router.push(`/chat/${conversationId}`);
    } catch (e) {
      notify('Could not open chat', errorText(e));
    } finally {
      setOpeningChat(false);
    }
  }

  function sendReport(reason: string) {
    report.mutate(
      { listingId: listing!.id, reason },
      {
        onSuccess: () => notify('Thank you', 'We will review this listing.'),
        onError: (e) => notify('Could not send report', errorText(e)),
      },
    );
  }

  function askReport() {
    choose(
      'Report this listing',
      'What is wrong with it?',
      ['Scam or fraud', 'Prohibited item'],
      sendReport,
    );
  }

  function askRemove() {
    confirmAction({
      title: 'Remove listing?',
      message: 'Buyers will no longer see it.',
      confirmLabel: 'Remove',
      destructive: true,
      onConfirm: () =>
        setStatus.mutate(
          { id: listing!.id, status: 'removed' },
          {
            onSuccess: () => router.back(),
            onError: (e) => notify('Could not remove', errorText(e)),
          },
        ),
    });
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: listing.title }} />

      <ScrollView contentContainerStyle={{ paddingBottom: spacing.xxl }}>
        {photoCount > 0 ? (
          <View style={{ width, alignSelf: 'center' }}>
            <ScrollView
              ref={photoScroll}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onScroll={onPhotoScroll}
              scrollEventThrottle={16}
            >
              {listing.listing_images.map((img) => (
                <Image
                  key={img.storage_path}
                  source={{ uri: imageUrl(img.storage_path) }}
                  style={{ width, height: photoHeight, backgroundColor: colors.card }}
                  contentFit="contain"
                  transition={200}
                />
              ))}
            </ScrollView>

            {photoCount > 1 ? (
              <View style={styles.dots}>
                {listing.listing_images.map((img, i) => (
                  <View
                    key={img.storage_path}
                    style={[styles.dot, i === photoIndex && styles.dotActive]}
                  />
                ))}
              </View>
            ) : null}

            {showArrows && photoIndex > 0 ? (
              <Pressable
                style={[styles.arrow, { left: spacing.md }]}
                onPress={() => goToPhoto(photoIndex - 1)}
              >
                <Ionicons name="chevron-back" size={22} color="#0F172A" />
              </Pressable>
            ) : null}
            {showArrows && photoIndex < photoCount - 1 ? (
              <Pressable
                style={[styles.arrow, { right: spacing.md }]}
                onPress={() => goToPhoto(photoIndex + 1)}
              >
                <Ionicons name="chevron-forward" size={22} color="#0F172A" />
              </Pressable>
            ) : null}

            {isSold ? (
              <View style={styles.soldBanner}>
                <Text style={styles.soldBannerText}>SOLD</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.body}>
          <View style={{ gap: spacing.xs }}>
            <Text style={styles.price}>{formatPrice(listing.price)}</Text>
            <Text style={styles.title}>{listing.title}</Text>
            <Text style={styles.posted}>Posted {timeAgo(listing.created_at)}</Text>
          </View>

          {!isMine && agreedPrice != null ? (
            <View style={styles.agreed}>
              <Ionicons name="pricetag" size={16} color={colors.success} />
              <Text style={styles.agreedText}>
                The seller accepted your offer of {formatPrice(agreedPrice)}.
              </Text>
            </View>
          ) : null}

          <View style={styles.tags}>
            <View style={styles.tag}>
              <Ionicons name="grid-outline" size={14} color={colors.primary} />
              <Text style={styles.tagText}>{labelFor(CATEGORIES, listing.category)}</Text>
            </View>
            <View style={styles.tag}>
              <Ionicons name="sparkles-outline" size={14} color={colors.primary} />
              <Text style={styles.tagText}>{labelFor(CONDITIONS, listing.condition)}</Text>
            </View>
          </View>

          {listing.description ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Description</Text>
              <Text style={styles.description}>{listing.description}</Text>
            </View>
          ) : null}

          <Pressable
            style={[styles.card, styles.sellerRow]}
            onPress={() => router.push(`/seller/${listing.seller_id}`)}
          >
            <Avatar name={sellerName} size={48} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.sellerName}>{isMine ? 'You' : sellerName}</Text>
              <View style={styles.ratingRow}>
                <Stars rating={average} size={13} />
                <Text style={styles.sellerSub}>
                  {count === 0 ? 'No reviews yet' : `${average.toFixed(1)} (${count})`}
                </Text>
              </View>
              {listing.seller?.campus ? (
                <Text style={styles.sellerSub}>{listing.seller.campus}</Text>
              ) : null}
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>

          {isMine ? (
            <View style={{ gap: spacing.md }}>
              <Button
                title="Edit listing"
                icon="create-outline"
                onPress={() => router.push(`/listing/edit/${listing.id}`)}
              />
              <Button
                title={isSold ? 'Mark as available' : 'Mark as sold'}
                variant="outline"
                icon={isSold ? 'refresh-outline' : 'checkmark-circle-outline'}
                loading={setStatus.isPending}
                onPress={() =>
                  setStatus.mutate({ id: listing.id, status: isSold ? 'active' : 'sold' })
                }
              />
              <Button title="Remove listing" variant="ghost" icon="trash-outline" onPress={askRemove} />
            </View>
          ) : (
            <Pressable onPress={askReport} style={styles.report}>
              <Ionicons name="flag-outline" size={15} color={colors.muted} />
              <Text style={{ color: colors.muted }}>Report this listing</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>

      {!isMine ? (
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
          <View style={styles.bottomInner}>
            <Pressable
              style={styles.iconButton}
              onPress={() => toggleFavorite.mutate({ listingId: listing.id, isFavorite })}
            >
              <Ionicons
                name={isFavorite ? 'heart' : 'heart-outline'}
                size={24}
                color={isFavorite ? '#EF4444' : colors.text}
              />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Button
                title="Chat"
                variant="outline"
                icon="chatbubble-ellipses-outline"
                onPress={messageSeller}
                loading={openingChat}
              />
            </View>
            <View style={{ flex: 1.4 }}>
              {openOrder ? (
                <Button
                  title="View order"
                  icon="bag-check-outline"
                  onPress={() => router.push(`/order/${openOrder.id}`)}
                />
              ) : (
                <Button
                  title={isSold ? 'Sold' : 'Buy now'}
                  icon="bag-handle-outline"
                  disabled={!isActive}
                  onPress={() => router.push(`/checkout/${listing.id}`)}
                />
              )}
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    dots: {
      position: 'absolute',
      bottom: spacing.md,
      alignSelf: 'center',
      flexDirection: 'row',
      gap: 6,
      backgroundColor: 'rgba(15, 23, 42, 0.5)',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: radius.pill,
    },
    dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.5)' },
    dotActive: { width: 16, backgroundColor: '#FFFFFF' },
    arrow: {
      position: 'absolute',
      top: '50%',
      marginTop: -22,
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: 'rgba(255, 255, 255, 0.92)',
      alignItems: 'center',
      justifyContent: 'center',
      ...shadow.card,
    },
    soldBanner: {
      position: 'absolute',
      top: spacing.lg,
      left: spacing.lg,
      backgroundColor: '#0F172A',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: radius.sm,
    },
    soldBannerText: { color: '#FFFFFF', fontWeight: '800', letterSpacing: 1.5 },
    body: { padding: spacing.lg, gap: spacing.lg, width: '100%', maxWidth: 560, alignSelf: 'center' },
    price: { fontSize: 30, fontWeight: '800', color: colors.primary },
    title: { fontSize: 20, fontWeight: '700', color: colors.text },
    posted: { fontSize: 13, color: colors.muted },
    agreed: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.card,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.success,
      padding: spacing.md,
    },
    agreedText: { flex: 1, fontSize: 14, color: colors.text, fontWeight: '600' },
    tags: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
    tag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.primarySoft,
      borderRadius: radius.pill,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    tagText: { fontSize: 13, fontWeight: '600', color: colors.primary },
    card: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.sm,
    },
    cardTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
    description: { fontSize: 15, lineHeight: 23, color: colors.text },
    sellerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    sellerName: { fontSize: 16, fontWeight: '700', color: colors.text },
    sellerSub: { fontSize: 13, color: colors.muted },
    ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    report: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'center',
      padding: spacing.sm,
    },
    bottomBar: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      backgroundColor: colors.card,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      ...shadow.floating,
    },
    bottomInner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      width: '100%',
      maxWidth: 560,
      alignSelf: 'center',
    },
    iconButton: {
      width: 54,
      height: 54,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
