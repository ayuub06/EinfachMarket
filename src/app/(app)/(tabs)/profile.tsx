import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Avatar, Button, EmptyState, Field, type IconName } from '@/components/ui';
import { radius, spacing, type ThemeColors } from '@/constants/theme';
import { useFavoriteIds, useMyListings, useSetListingStatus } from '@/hooks/useListings';
import { useUnreadCount } from '@/hooks/useNotifications';
import { deleteMyAccount, useProfile, useUpdateProfile } from '@/hooks/useProfile';
import { formatPrice } from '@/lib/config';
import { confirmAction, errorText, notify } from '@/lib/dialog';
import { imageUrl } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import { useStyles, useTheme, type ThemePreference } from '@/providers/ThemeProvider';

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: IconName }[] = [
  { value: 'system', label: 'Auto', icon: 'phone-portrait-outline' },
  { value: 'light', label: 'Light', icon: 'sunny-outline' },
  { value: 'dark', label: 'Dark', icon: 'moon-outline' },
];

function MenuRow({
  icon,
  label,
  badge,
  danger,
  onPress,
}: {
  icon: IconName;
  label: string;
  badge?: number;
  danger?: boolean;
  onPress: () => void;
}) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const color = danger ? colors.danger : colors.text;
  return (
    <Pressable style={({ pressed }) => [styles.menuRow, pressed && { opacity: 0.6 }]} onPress={onPress}>
      <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.primary} />
      <Text style={[styles.menuLabel, { color }]}>{label}</Text>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const styles = useStyles(makeStyles);
  const { colors, preference, setPreference } = useTheme();
  const { session, userId, signOut } = useAuth();

  const { data: profile } = useProfile();
  const updateProfile = useUpdateProfile();
  const { data: myListings = [] } = useMyListings();
  const { data: favoriteIds = [] } = useFavoriteIds();
  const unreadCount = useUnreadCount();
  const setStatus = useSetListingStatus();

  const [fullName, setFullName] = useState('');
  const [campus, setCampus] = useState('');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name);
      setCampus(profile.campus);
    }
  }, [profile]);

  const activeCount = myListings.filter((l) => l.status === 'active').length;
  const soldCount = myListings.filter((l) => l.status === 'sold').length;

  function save() {
    updateProfile.mutate(
      { full_name: fullName, campus },
      {
        onSuccess: () => setEditing(false),
        onError: (e) => notify('Could not save', errorText(e)),
      },
    );
  }

  function askSignOut() {
    confirmAction({
      title: 'Sign out?',
      message: 'You will need to sign in again to use the app.',
      confirmLabel: 'Sign out',
      destructive: true,
      onConfirm: signOut,
    });
  }

  function askDeleteAccount() {
    confirmAction({
      title: 'Delete your account?',
      message:
        'Your profile, listings, chats and orders will be permanently deleted. This cannot be undone.',
      confirmLabel: 'Delete account',
      destructive: true,
      onConfirm: async () => {
        try {
          await deleteMyAccount();
          await signOut();
        } catch (e) {
          notify('Could not delete the account', errorText(e));
        }
      },
    });
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <Avatar name={profile?.full_name ?? ''} size={72} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.name} numberOfLines={1}>
            {profile?.full_name || 'Student'}
          </Text>
          {profile?.campus ? <Text style={styles.sub}>{profile.campus}</Text> : null}
          <Text style={styles.sub} numberOfLines={1}>
            {session?.user.email}
          </Text>
        </View>
        <Pressable onPress={() => setEditing((v) => !v)} hitSlop={10}>
          <Ionicons name={editing ? 'close' : 'create-outline'} size={22} color={colors.primary} />
        </Pressable>
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.statNumber}>{activeCount}</Text>
          <Text style={styles.statLabel}>Active</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <Text style={styles.statNumber}>{soldCount}</Text>
          <Text style={styles.statLabel}>Sold</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <Text style={styles.statNumber}>{favoriteIds.length}</Text>
          <Text style={styles.statLabel}>Saved</Text>
        </View>
      </View>

      {editing ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Edit profile</Text>
          <Field label="Full name" value={fullName} onChangeText={setFullName} />
          <Field label="Campus" value={campus} onChangeText={setCampus} />
          <Button
            title="Save changes"
            onPress={save}
            loading={updateProfile.isPending}
            disabled={!fullName.trim()}
          />
        </View>
      ) : null}

      <View style={[styles.card, { gap: 0, paddingVertical: spacing.sm }]}>
        <MenuRow icon="bag-handle-outline" label="My orders" onPress={() => router.push('/orders')} />
        <View style={styles.menuDivider} />
        <MenuRow
          icon="notifications-outline"
          label="Notifications"
          badge={unreadCount}
          onPress={() => router.push('/notifications')}
        />
        <View style={styles.menuDivider} />
        <MenuRow
          icon="star-outline"
          label="My public profile and reviews"
          onPress={() => userId && router.push(`/seller/${userId}`)}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Appearance</Text>
        <View style={styles.segment}>
          {THEME_OPTIONS.map((option) => {
            const selected = preference === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => setPreference(option.value)}
                style={[styles.segmentItem, selected && styles.segmentItemSelected]}
              >
                <Ionicons
                  name={option.icon}
                  size={16}
                  color={selected ? colors.onPrimary : colors.muted}
                />
                <Text style={[styles.segmentText, selected && { color: colors.onPrimary }]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>My listings</Text>
        {myListings.length === 0 ? (
          <EmptyState
            icon="pricetags-outline"
            title="You have no listings"
            subtitle="Use the Sell tab to post your first item."
          />
        ) : (
          myListings.map((listing) => {
            const cover = listing.listing_images[0];
            const isSold = listing.status === 'sold';
            return (
              <Pressable
                key={listing.id}
                style={styles.listingRow}
                onPress={() => router.push(`/listing/${listing.id}`)}
              >
                {cover ? (
                  <Image
                    source={{ uri: imageUrl(cover.storage_path) }}
                    style={styles.thumb}
                    contentFit="cover"
                  />
                ) : (
                  <View style={styles.thumb} />
                )}
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.listingTitle} numberOfLines={1}>
                    {listing.title}
                  </Text>
                  <Text style={styles.listingPrice}>{formatPrice(listing.price)}</Text>
                  <Text style={[styles.status, { color: isSold ? colors.muted : colors.success }]}>
                    {isSold ? 'Sold' : 'Active'}
                  </Text>
                </View>
                <Pressable
                  onPress={() =>
                    setStatus.mutate({ id: listing.id, status: isSold ? 'active' : 'sold' })
                  }
                  style={styles.statusButton}
                  hitSlop={6}
                >
                  <Text style={styles.statusButtonText}>{isSold ? 'Relist' : 'Mark sold'}</Text>
                </Pressable>
              </Pressable>
            );
          })
        )}
      </View>

      <View style={[styles.card, { gap: 0, paddingVertical: spacing.sm }]}>
        <MenuRow
          icon="document-text-outline"
          label="Terms and privacy"
          onPress={() => router.push('/legal')}
        />
        <View style={styles.menuDivider} />
        <MenuRow icon="log-out-outline" label="Sign out" onPress={askSignOut} />
        <View style={styles.menuDivider} />
        <MenuRow icon="trash-outline" label="Delete my account" danger onPress={askDeleteAccount} />
      </View>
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
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
    name: { fontSize: 22, fontWeight: '800', color: colors.text },
    sub: { fontSize: 14, color: colors.muted },
    stats: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      paddingVertical: spacing.lg,
    },
    stat: { flex: 1, alignItems: 'center', gap: 2 },
    statNumber: { fontSize: 22, fontWeight: '800', color: colors.text },
    statLabel: { fontSize: 13, color: colors.muted },
    statDivider: { width: 1, backgroundColor: colors.border },
    card: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.md,
    },
    cardTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
    menuRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 14 },
    menuLabel: { flex: 1, fontSize: 15, fontWeight: '600' },
    menuDivider: { height: 1, backgroundColor: colors.border },
    badge: {
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      paddingHorizontal: 6,
      backgroundColor: colors.danger,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
    segment: {
      flexDirection: 'row',
      backgroundColor: colors.background,
      borderRadius: radius.md,
      padding: 4,
      gap: 4,
    },
    segmentItem: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: radius.sm,
    },
    segmentItemSelected: { backgroundColor: colors.primary },
    segmentText: { fontSize: 14, fontWeight: '600', color: colors.muted },
    listingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    thumb: {
      width: 60,
      height: 60,
      borderRadius: radius.md,
      backgroundColor: colors.skeleton,
    },
    listingTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
    listingPrice: { fontSize: 14, fontWeight: '700', color: colors.text },
    status: { fontSize: 12, fontWeight: '600' },
    statusButton: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: radius.pill,
      backgroundColor: colors.primarySoft,
    },
    statusButtonText: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  });
