import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ListingCard, ListingCardSkeleton } from '@/components/ListingCard';
import { Avatar, Chip, EmptyState } from '@/components/ui';
import { radius, spacing, type ThemeColors } from '@/constants/theme';
import { useFavoriteListings, useListings } from '@/hooks/useListings';
import { useNotifications } from '@/hooks/useNotifications';
import { useProfile } from '@/hooks/useProfile';
import { CATEGORIES, labelFor } from '@/lib/config';
import { greeting } from '@/lib/time';
import { useStyles, useTheme } from '@/providers/ThemeProvider';

const SAVED = '__saved__';
const SKELETONS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MAX_WIDTH = 1200;

export default function BrowseScreen() {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { data: profile } = useProfile();
  const { data: notifications = [] } = useNotifications();
  const hasUnread = notifications.some((n) => !n.read_at);

  // Phones get 2 columns; wider screens get more, so cards stay a sensible size.
  const { width: windowWidth } = useWindowDimensions();
  const contentWidth = Math.min(windowWidth, MAX_WIDTH);
  const isWide = windowWidth >= 768;
  const columns = Math.max(2, Math.min(6, Math.floor(contentWidth / 220)));
  const cardWidth = (contentWidth - spacing.lg * 2 - spacing.md * (columns - 1)) / columns;

  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<string | null>(null);

  // Wait until the user stops typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText), 350);
    return () => clearTimeout(timer);
  }, [searchText]);

  const showSaved = filter === SAVED;
  const feed = useListings({ search, category: showSaved ? null : filter });
  const saved = useFavoriteListings(showSaved);

  const listings = showSaved ? (saved.data ?? []) : (feed.data?.pages.flat() ?? []);
  const isLoading = showSaved ? saved.isLoading : feed.isLoading;
  const isRefreshing = showSaved
    ? saved.isRefetching
    : feed.isRefetching && !feed.isFetchingNextPage;

  const firstName = profile?.full_name.trim().split(' ')[0];
  const sectionTitle = showSaved
    ? 'Saved items'
    : search.trim()
      ? `Results for "${search.trim()}"`
      : filter
        ? labelFor(CATEGORIES, filter)
        : 'Fresh on campus';

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.content}>
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting}>{greeting()}</Text>
          <Text style={styles.name} numberOfLines={1}>
            {firstName ? `${firstName} 👋` : 'Welcome 👋'}
          </Text>
        </View>
        <Pressable style={styles.bell} onPress={() => router.push('/notifications')} hitSlop={8}>
          <Ionicons name="notifications-outline" size={22} color={colors.text} />
          {hasUnread ? <View style={styles.bellDot} /> : null}
        </Pressable>
        <Pressable onPress={() => router.push('/profile')} hitSlop={8}>
          <Avatar name={profile?.full_name ?? ''} size={42} />
        </Pressable>
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search books, phones, furniture..."
          placeholderTextColor={colors.muted}
          style={styles.searchInput}
          returnKeyType="search"
          editable={!showSaved}
        />
        {searchText ? (
          <Pressable onPress={() => setSearchText('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>

      {isWide ? (
        <View style={[styles.chips, { flexDirection: 'row', flexWrap: 'wrap' }]}>
          <Chip
            label="All"
            icon="apps-outline"
            selected={filter === null}
            onPress={() => setFilter(null)}
          />
          <Chip
            label="Saved"
            icon="heart-outline"
            selected={showSaved}
            onPress={() => setFilter(SAVED)}
          />
          {CATEGORIES.map((c) => (
            <Chip
              key={c.value}
              label={c.label}
              icon={c.icon}
              selected={filter === c.value}
              onPress={() => setFilter(c.value)}
            />
          ))}
        </View>
      ) : (
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
          <Chip
            label="All"
            icon="apps-outline"
            selected={filter === null}
            onPress={() => setFilter(null)}
          />
          <Chip
            label="Saved"
            icon="heart-outline"
            selected={showSaved}
            onPress={() => setFilter(SAVED)}
          />
          {CATEGORIES.map((c) => (
            <Chip
              key={c.value}
              label={c.label}
              icon={c.icon}
              selected={filter === c.value}
              onPress={() => setFilter(c.value)}
            />
          ))}
          </ScrollView>
        </View>
      )}

      <Text style={styles.sectionTitle} numberOfLines={1}>
        {sectionTitle}
      </Text>

      {isLoading ? (
        <View style={styles.skeletonGrid}>
          {SKELETONS.slice(0, columns * 2).map((i) => (
            <View key={i} style={{ width: cardWidth }}>
              <ListingCardSkeleton />
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          data={listings}
          keyExtractor={(item) => item.id}
          key={columns}
          numColumns={columns}
          columnWrapperStyle={{ gap: spacing.md }}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <View style={{ width: cardWidth }}>
              <ListingCard listing={item} />
            </View>
          )}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => (showSaved ? saved.refetch() : feed.refetch())}
              tintColor={colors.primary}
            />
          }
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (!showSaved && feed.hasNextPage && !feed.isFetchingNextPage) feed.fetchNextPage();
          }}
          ListFooterComponent={
            feed.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : null
          }
          ListEmptyComponent={
            <EmptyState
              icon={showSaved ? 'heart-outline' : 'search-outline'}
              title={showSaved ? 'Nothing saved yet' : 'No listings found'}
              subtitle={
                showSaved
                  ? 'Tap the heart on a listing to save it for later.'
                  : 'Try another search, or be the first to sell something.'
              }
            />
          }
        />
      )}
      </View>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.lg,
    },
    bell: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bellDot: {
      position: 'absolute',
      top: 9,
      right: 10,
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: colors.danger,
    },
    greeting: { fontSize: 14, color: colors.muted },
    name: { fontSize: 24, fontWeight: '800', color: colors.text },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginHorizontal: spacing.lg,
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
    },
    searchInput: { flex: 1, paddingVertical: 13, fontSize: 16, color: colors.text },
    chips: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingVertical: spacing.lg },
    sectionTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.md,
    },
    list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.md, flexGrow: 1 },
    skeletonGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      paddingHorizontal: spacing.lg,
      gap: spacing.md,
    },
  });
