import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radius, spacing, type ThemeColors } from '@/constants/theme';
import { useStyles, useTheme } from '@/providers/ThemeProvider';

// TEMPLATE TEXT. Before real users join, replace the bracketed parts and have the
// wording checked against the law that applies where you operate.
const TERMS: { title: string; text: string }[] = [
  {
    title: '1. What Campus Market is',
    text: 'Campus Market lets students list items for sale and contact each other. We are not a party to any sale. Buyers and sellers deal with each other directly and are responsible for their own transactions.',
  },
  {
    title: '2. Your account',
    text: 'You must sign up with your own school email address and keep your password private. You are responsible for what happens under your account.',
  },
  {
    title: '3. What you may list',
    text: 'Only list items you own and are allowed to sell. Illegal, dangerous, stolen or counterfeit items are not allowed. We may remove listings and close accounts that break these rules.',
  },
  {
    title: '4. Meeting and paying',
    text: 'Meet in a public place on campus and check the item before paying. Payments made in person are between the buyer and the seller. We cannot refund or guarantee them.',
  },
  {
    title: '5. Behaviour',
    text: 'Be honest in listings and respectful in chat. Harassment, scams and spam lead to removal. Use the report button on a listing to flag a problem.',
  },
  {
    title: '6. Contact',
    text: 'Questions about these terms: [your contact email].',
  },
];

const PRIVACY: { title: string; text: string }[] = [
  {
    title: 'What we store',
    text: 'Your name, campus and school email address; the listings, photos, messages, orders and reviews you create; and, if you allow notifications, a notification token for your device.',
  },
  {
    title: 'Why we store it',
    text: 'Only to run the marketplace: showing your listings, delivering your messages, tracking your orders and sending the notifications you asked for.',
  },
  {
    title: 'Who can see it',
    text: 'Other signed-in students can see your name, campus, listings and reviews. Messages and orders are visible only to the two people involved. We do not sell your data.',
  },
  {
    title: 'Where it is kept',
    text: 'Data is stored with our hosting provider, Supabase. [Add the region of your project and any other service you use.]',
  },
  {
    title: 'Your choices',
    text: 'You can edit your profile at any time. "Delete my account" in the Profile tab permanently removes your profile, listings, chats and orders.',
  },
  {
    title: 'Contact',
    text: 'Questions about your data: [your contact email].',
  },
];

export default function LegalScreen() {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const [tab, setTab] = useState<'terms' | 'privacy'>('terms');
  const sections = tab === 'terms' ? TERMS : PRIVACY;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          hitSlop={10}
          style={styles.back}
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={styles.heading}>Terms and privacy</Text>
      </View>

      <View style={styles.segment}>
        {(['terms', 'privacy'] as const).map((value) => {
          const selected = tab === value;
          return (
            <Pressable
              key={value}
              onPress={() => setTab(value)}
              style={[styles.segmentItem, selected && styles.segmentItemSelected]}
            >
              <Text style={[styles.segmentText, selected && { color: colors.onPrimary }]}>
                {value === 'terms' ? 'Terms of use' : 'Privacy policy'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        {sections.map((section) => (
          <View key={section.title} style={styles.card}>
            <Text style={styles.title}>{section.title}</Text>
            <Text style={styles.text}>{section.text}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
    },
    back: { padding: 4 },
    heading: { fontSize: 20, fontWeight: '800', color: colors.text },
    segment: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderRadius: radius.md,
      padding: 4,
      gap: 4,
      marginHorizontal: spacing.lg,
      alignSelf: 'center',
      width: '100%',
      maxWidth: 720 - spacing.lg * 2,
    },
    segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.sm },
    segmentItemSelected: { backgroundColor: colors.primary },
    segmentText: { fontSize: 14, fontWeight: '700', color: colors.muted },
    container: {
      padding: spacing.lg,
      gap: spacing.md,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.sm,
    },
    title: { fontSize: 15, fontWeight: '800', color: colors.text },
    text: { fontSize: 14, lineHeight: 22, color: colors.muted },
  });
