import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button, Chip, EmptyState, Field, Loader } from '@/components/ui';
import { radius, spacing, type ThemeColors } from '@/constants/theme';
import { useListing, useUpdateListing } from '@/hooks/useListings';
import { CATEGORIES, CONDITIONS, CURRENCY, MAX_IMAGES } from '@/lib/config';
import { errorText, notify } from '@/lib/dialog';
import { imageUrl } from '@/lib/supabase';
import type { ListingImage } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';
import { useStyles, useTheme } from '@/providers/ThemeProvider';

export default function EditListingScreen() {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();

  const { data: listing, isLoading } = useListing(id);
  const updateListing = useUpdateListing();

  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('other');
  const [condition, setCondition] = useState('good');
  const [keptImages, setKeptImages] = useState<ListingImage[]>([]);
  const [removedPaths, setRemovedPaths] = useState<string[]>([]);
  const [newUris, setNewUris] = useState<string[]>([]);

  // Fill the form once, when the listing first arrives.
  useEffect(() => {
    if (listing && loadedId !== listing.id) {
      setLoadedId(listing.id);
      setTitle(listing.title);
      setDescription(listing.description);
      setPrice(String(Number(listing.price)));
      setCategory(listing.category);
      setCondition(listing.condition);
      setKeptImages(listing.listing_images);
      setRemovedPaths([]);
      setNewUris([]);
    }
  }, [listing, loadedId]);

  if (isLoading) return <Loader />;
  if (!listing || listing.seller_id !== userId) {
    return <EmptyState icon="lock-closed-outline" title="You cannot edit this listing" />;
  }

  const photoCount = keptImages.length + newUris.length;

  async function pickImages() {
    const remaining = MAX_IMAGES - photoCount;
    if (remaining <= 0) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.5,
    });
    if (!result.canceled) {
      setNewUris((current) => [...current, ...result.assets.map((a) => a.uri)].slice(0, remaining));
    }
  }

  function removeExisting(image: ListingImage) {
    setKeptImages((current) => current.filter((i) => i.storage_path !== image.storage_path));
    setRemovedPaths((current) => [...current, image.storage_path]);
  }

  function save() {
    const priceNumber = Number(price.replace(',', '.'));
    if (title.trim().length < 3) {
      notify('Title too short', 'Use at least 3 characters.');
      return;
    }
    if (price.trim() === '' || Number.isNaN(priceNumber) || priceNumber < 0) {
      notify('Invalid price', 'Enter a number, or 0 to give the item away.');
      return;
    }
    if (photoCount === 0) {
      notify('Keep at least one photo', 'A listing needs a photo.');
      return;
    }

    const lastPosition = keptImages.reduce((max, i) => Math.max(max, i.position), -1);
    updateListing.mutate(
      {
        id,
        title,
        description,
        price: priceNumber,
        category,
        condition,
        removedPaths,
        newImageUris: newUris,
        nextPosition: lastPosition + 1,
      },
      {
        onSuccess: () => router.back(),
        onError: (e) => notify('Could not save', errorText(e)),
      },
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      <Stack.Screen options={{ title: 'Edit listing' }} />

      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Photos</Text>
            <Text style={styles.counter}>
              {photoCount}/{MAX_IMAGES}
            </Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.photoRow}>
              {photoCount < MAX_IMAGES ? (
                <Pressable style={[styles.photo, styles.addPhoto]} onPress={pickImages}>
                  <Ionicons name="camera" size={26} color={colors.primary} />
                  <Text style={styles.addPhotoText}>Add photo</Text>
                </Pressable>
              ) : null}
              {keptImages.map((image) => (
                <View key={image.storage_path}>
                  <Image
                    source={{ uri: imageUrl(image.storage_path) }}
                    style={styles.photo}
                    contentFit="cover"
                  />
                  <Pressable style={styles.removePhoto} onPress={() => removeExisting(image)} hitSlop={8}>
                    <Ionicons name="close" size={14} color="#fff" />
                  </Pressable>
                </View>
              ))}
              {newUris.map((uri) => (
                <View key={uri}>
                  <Image source={{ uri }} style={styles.photo} contentFit="cover" />
                  <Pressable
                    style={styles.removePhoto}
                    onPress={() => setNewUris((current) => current.filter((u) => u !== uri))}
                    hitSlop={8}
                  >
                    <Ionicons name="close" size={14} color="#fff" />
                  </Pressable>
                </View>
              ))}
            </View>
          </ScrollView>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Details</Text>
          <Field label="Title" value={title} onChangeText={setTitle} maxLength={80} />
          <Field
            label={`Price (${CURRENCY})`}
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
          />
          <Text style={styles.hint}>
            Lowering the price sends an alert to everyone who saved this item.
          </Text>
          <Field
            label="Description"
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={2000}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Category</Text>
          <View style={styles.chipWrap}>
            {CATEGORIES.map((c) => (
              <Chip
                key={c.value}
                label={c.label}
                icon={c.icon}
                selected={category === c.value}
                onPress={() => setCategory(c.value)}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Condition</Text>
          <View style={styles.chipWrap}>
            {CONDITIONS.map((c) => (
              <Chip
                key={c.value}
                label={c.label}
                selected={condition === c.value}
                onPress={() => setCondition(c.value)}
              />
            ))}
          </View>
        </View>

        <Button
          title="Save changes"
          icon="checkmark-outline"
          onPress={save}
          loading={updateListing.isPending}
        />
      </ScrollView>
    </KeyboardAvoidingView>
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
    section: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.md,
    },
    sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
    counter: { fontSize: 13, color: colors.muted, fontWeight: '600' },
    hint: { fontSize: 12, color: colors.muted },
    photoRow: { flexDirection: 'row', gap: spacing.md, paddingTop: 6, paddingRight: 6 },
    photo: { width: 96, height: 96, borderRadius: radius.md, backgroundColor: colors.skeleton },
    addPhoto: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      backgroundColor: colors.primarySoft,
      borderWidth: 1.5,
      borderColor: colors.primary,
      borderStyle: 'dashed',
    },
    addPhotoText: { color: colors.primary, fontSize: 12, fontWeight: '600' },
    removePhoto: {
      position: 'absolute',
      top: -6,
      right: -6,
      backgroundColor: colors.danger,
      borderRadius: radius.pill,
      padding: 4,
    },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  });
