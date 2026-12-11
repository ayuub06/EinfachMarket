import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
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

import { Button, Chip, Field } from '@/components/ui';
import { radius, spacing, type ThemeColors } from '@/constants/theme';
import { useCreateListing } from '@/hooks/useListings';
import { CATEGORIES, CONDITIONS, CURRENCY, MAX_IMAGES } from '@/lib/config';
import { errorText, notify } from '@/lib/dialog';
import { useStyles, useTheme } from '@/providers/ThemeProvider';

export default function SellScreen() {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState<string>('books');
  const [condition, setCondition] = useState<string>('good');
  const [imageUris, setImageUris] = useState<string[]>([]);

  const createListing = useCreateListing();

  async function pickImages() {
    const remaining = MAX_IMAGES - imageUris.length;
    if (remaining <= 0) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.5, // compress on the phone to save storage and data
    });
    if (!result.canceled) {
      setImageUris((current) =>
        [...current, ...result.assets.map((a) => a.uri)].slice(0, MAX_IMAGES),
      );
    }
  }

  function submit() {
    const priceNumber = Number(price.replace(',', '.'));
    if (title.trim().length < 3) {
      notify('Title too short', 'Use at least 3 characters.');
      return;
    }
    if (price.trim() === '' || Number.isNaN(priceNumber) || priceNumber < 0) {
      notify('Invalid price', 'Enter a number, or 0 to give the item away.');
      return;
    }
    if (imageUris.length === 0) {
      notify('Add a photo', 'Listings with photos sell much faster.');
      return;
    }

    createListing.mutate(
      { title, description, price: priceNumber, category, condition, imageUris },
      {
        onSuccess: (id) => {
          setTitle('');
          setDescription('');
          setPrice('');
          setImageUris([]);
          router.push(`/listing/${id}`);
        },
        onError: (e) => {
          console.error('Publish failed', e);
          notify('Could not publish', errorText(e));
        },
      },
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Photos</Text>
            <Text style={styles.counter}>
              {imageUris.length}/{MAX_IMAGES}
            </Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.photoRow}>
              {imageUris.length < MAX_IMAGES ? (
                <Pressable style={[styles.photo, styles.addPhoto]} onPress={pickImages}>
                  <Ionicons name="camera" size={26} color={colors.primary} />
                  <Text style={styles.addPhotoText}>Add photo</Text>
                </Pressable>
              ) : null}
              {imageUris.map((uri, i) => (
                <View key={uri}>
                  <Image source={{ uri }} style={styles.photo} contentFit="cover" />
                  {i === 0 ? (
                    <View style={styles.coverTag}>
                      <Text style={styles.coverTagText}>Cover</Text>
                    </View>
                  ) : null}
                  <Pressable
                    style={styles.removePhoto}
                    onPress={() => setImageUris((current) => current.filter((u) => u !== uri))}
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
          <Field
            label="Title"
            value={title}
            onChangeText={setTitle}
            maxLength={80}
            placeholder="What are you selling?"
          />
          <Field
            label={`Price (${CURRENCY})`}
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
            placeholder="0 = free"
          />
          <Field
            label="Description"
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={2000}
            placeholder="Details a buyer should know"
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
          title="Publish listing"
          icon="rocket-outline"
          onPress={submit}
          loading={createListing.isPending}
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
    coverTag: {
      position: 'absolute',
      left: 6,
      bottom: 6,
      backgroundColor: 'rgba(15, 23, 42, 0.72)',
      borderRadius: radius.pill,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    coverTagText: { color: '#fff', fontSize: 10, fontWeight: '700' },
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
