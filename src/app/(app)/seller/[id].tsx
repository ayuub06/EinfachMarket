import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { ListingCard } from '@/components/ListingCard';
import { Stars } from '@/components/Stars';
import { Avatar, EmptyState, Loader } from '@/components/ui';
import { radius, spacing, type ThemeColors } from '@/constants/theme';
import { useSellerListings } from '@/hooks/useListings';
import { usePublicProfile } from '@/hooks/useProfile';
import { ratingSummary, useSellerReviews } from '@/hooks/useReviews';
import { timeAgo } from '@/lib/time';
import { useStyles } from '@/providers/ThemeProvider';

const MAX_WIDTH = 900;

export default function SellerScreen() {
  const styles = useStyles(makeStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width: windowWidth } = useWindowDimensions();

  const { data: profile, isLoading } = usePublicProfile(id);
  const { data: listings = [] } = useSellerListings(id);
  const { data: reviews = [] } = useSellerReviews(id);

  if (isLoading) return <Loader />;
  if (!profile) return <EmptyState icon="person-outline" title="Seller not found" />;

  const { average, count } = ratingSummary(reviews);
  const name = profile.full_name || 'Student';

  const contentWidth = Math.min(windowWidth, MAX_WIDTH) - spacing.lg * 2;
  const columns = Math.max(2, Math.min(4, Math.floor(contentWidth / 200)));
  const cardWidth = (contentWidth - spacing.md * (columns - 1)) / columns;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: name }} />

      <View style={styles.header}>
        <Avatar name={name} size={84} />
        <Text style={styles.name}>{name}</Text>
        {profile.campus ? <Text style={styles.sub}>{profile.campus}</Text> : null}
        <View style={styles.ratingRow}>
          <Stars rating={average} size={18} />
          <Text style={styles.ratingText}>
            {count === 0
              ? 'No reviews yet'
              : `${average.toFixed(1)} · ${count} review${count === 1 ? '' : 's'}`}
          </Text>
        </View>
        <Text style={styles.sub}>
          Member since{' '}
          {new Date(profile.created_at).toLocaleDateString(undefined, {
            month: 'long',
            year: 'numeric',
          })}
        </Text>
      </View>

      <Text style={styles.sectionTitle}>Items for sale ({listings.length})</Text>
      {listings.length === 0 ? (
        <EmptyState icon="pricetags-outline" title="Nothing for sale right now" />
      ) : (
        <View style={styles.grid}>
          {listings.map((listing) => (
            <View key={listing.id} style={{ width: cardWidth }}>
              <ListingCard listing={listing} />
            </View>
          ))}
        </View>
      )}

      <Text style={styles.sectionTitle}>Reviews ({count})</Text>
      {reviews.length === 0 ? (
        <EmptyState
          icon="star-outline"
          title="No reviews yet"
          subtitle="Buyers can leave a review after a completed order."
        />
      ) : (
        reviews.map((review) => (
          <View key={review.id} style={styles.review}>
            <View style={styles.reviewTop}>
              <Avatar name={review.reviewer?.full_name ?? ''} size={34} />
              <View style={{ flex: 1 }}>
                <Text style={styles.reviewName}>{review.reviewer?.full_name || 'Student'}</Text>
                <Text style={styles.reviewTime}>{timeAgo(review.created_at)}</Text>
              </View>
              <Stars rating={review.rating} size={14} />
            </View>
            {review.comment ? <Text style={styles.reviewText}>{review.comment}</Text> : null}
          </View>
        ))
      )}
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
      maxWidth: MAX_WIDTH,
      alignSelf: 'center',
    },
    header: {
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: spacing.xl,
    },
    name: { fontSize: 22, fontWeight: '800', color: colors.text, marginTop: spacing.sm },
    sub: { fontSize: 14, color: colors.muted },
    ratingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginVertical: 4 },
    ratingText: { fontSize: 14, fontWeight: '600', color: colors.text },
    sectionTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
    review: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.sm,
    },
    reviewTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    reviewName: { fontSize: 14, fontWeight: '700', color: colors.text },
    reviewTime: { fontSize: 12, color: colors.muted },
    reviewText: { fontSize: 14, color: colors.text, lineHeight: 20 },
  });
