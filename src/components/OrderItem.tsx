import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { radius, spacing, type ThemeColors } from '@/constants/theme';
import { imageUrl } from '@/lib/supabase';
import type { ListingImage } from '@/lib/types';
import { useStyles } from '@/providers/ThemeProvider';

/** The small "photo + title + line of detail" block used in checkout and orders. */
export function OrderItem({
  title,
  detail,
  images,
  right,
}: {
  title: string;
  detail?: string;
  images: ListingImage[] | undefined;
  right?: ReactNode;
}) {
  const styles = useStyles(makeStyles);
  const cover = images?.[0];

  return (
    <View style={styles.row}>
      {cover ? (
        <Image source={{ uri: imageUrl(cover.storage_path) }} style={styles.thumb} contentFit="cover" />
      ) : (
        <View style={styles.thumb} />
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        {detail ? (
          <Text style={styles.detail} numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    thumb: { width: 64, height: 64, borderRadius: radius.md, backgroundColor: colors.skeleton },
    title: { fontSize: 16, fontWeight: '700', color: colors.text },
    detail: { fontSize: 13, color: colors.muted },
  });
