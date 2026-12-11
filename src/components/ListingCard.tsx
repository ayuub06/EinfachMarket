import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PressableScale, Skeleton } from '@/components/ui';
import { radius, shadow, spacing, type ThemeColors } from '@/constants/theme';
import { useFavoriteIds, useToggleFavorite } from '@/hooks/useListings';
import { CONDITIONS, formatPrice, labelFor } from '@/lib/config';
import { imageUrl } from '@/lib/supabase';
import { timeAgo } from '@/lib/time';
import type { Listing } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';
import { useStyles, useTheme } from '@/providers/ThemeProvider';

export function ListingCard({ listing }: { listing: Listing }) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const { userId } = useAuth();
  const { data: favoriteIds = [] } = useFavoriteIds();
  const toggleFavorite = useToggleFavorite();

  const cover = listing.listing_images[0];
  const isMine = listing.seller_id === userId;
  const isFavorite = favoriteIds.includes(listing.id);
  const isSold = listing.status === 'sold';

  return (
    <PressableScale style={styles.card} onPress={() => router.push(`/listing/${listing.id}`)}>
      <View>
        {cover ? (
          <Image
            source={{ uri: imageUrl(cover.storage_path) }}
            style={styles.image}
            contentFit="cover"
            transition={200}
          />
        ) : (
          <View style={[styles.image, styles.placeholder]}>
            <Ionicons name="image-outline" size={28} color={colors.muted} />
          </View>
        )}

        {isSold ? (
          <View style={styles.soldOverlay}>
            <Text style={styles.soldText}>SOLD</Text>
          </View>
        ) : (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{labelFor(CONDITIONS, listing.condition)}</Text>
          </View>
        )}

        {!isMine ? (
          <Pressable
            style={styles.heart}
            hitSlop={8}
            onPress={() => toggleFavorite.mutate({ listingId: listing.id, isFavorite })}
          >
            <Ionicons
              name={isFavorite ? 'heart' : 'heart-outline'}
              size={18}
              color={isFavorite ? '#EF4444' : '#0F172A'}
            />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.body}>
        <Text style={styles.price}>{formatPrice(listing.price)}</Text>
        <Text style={styles.title} numberOfLines={1}>
          {listing.title}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {listing.seller?.campus ? `${listing.seller.campus} · ` : ''}
          {timeAgo(listing.created_at)}
        </Text>
      </View>
    </PressableScale>
  );
}

/** Placeholder shown in the grid while listings load. */
export function ListingCardSkeleton() {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.card}>
      <Skeleton style={{ width: '100%', aspectRatio: 1, borderRadius: 0 }} />
      <View style={[styles.body, { gap: 8 }]}>
        <Skeleton style={{ width: '50%', height: 16 }} />
        <Skeleton style={{ width: '85%', height: 12 }} />
        <Skeleton style={{ width: '60%', height: 10 }} />
      </View>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      overflow: 'hidden',
      ...shadow.card,
    },
    image: { width: '100%', aspectRatio: 1, backgroundColor: colors.skeleton },
    placeholder: { alignItems: 'center', justifyContent: 'center' },
    badge: {
      position: 'absolute',
      left: spacing.sm,
      bottom: spacing.sm,
      backgroundColor: 'rgba(15, 23, 42, 0.72)',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.pill,
    },
    badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '600' },
    soldOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: colors.overlay,
      alignItems: 'center',
      justifyContent: 'center',
    },
    soldText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', letterSpacing: 2 },
    heart: {
      position: 'absolute',
      top: spacing.sm,
      right: spacing.sm,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: 'rgba(255, 255, 255, 0.92)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: { padding: spacing.md, gap: 3 },
    price: { fontSize: 16, fontWeight: '800', color: colors.text },
    title: { fontSize: 14, color: colors.text },
    meta: { fontSize: 12, color: colors.muted },
  });
