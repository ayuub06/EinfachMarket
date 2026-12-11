import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, type IconName } from '@/components/ui';
import { radius, spacing, type ThemeColors } from '@/constants/theme';
import { useStyles, useTheme } from '@/providers/ThemeProvider';

const ONBOARDED_KEY = 'onboarded';

const SLIDES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'storefront',
    title: 'Your campus marketplace',
    text: 'Buy and sell books, electronics, furniture and more with students around you.',
  },
  {
    icon: 'chatbubbles',
    title: 'Chat in real time',
    text: 'Message sellers instantly and get notified the moment they reply.',
  },
  {
    icon: 'shield-checkmark',
    title: 'Students only',
    text: 'Accounts use a school email, so you always deal with people from your campus.',
  },
];

export default function WelcomeScreen() {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const scrollRef = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);

  const isLast = index === SLIDES.length - 1;

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  }

  async function finish() {
    await AsyncStorage.setItem(ONBOARDED_KEY, '1').catch(() => {});
    router.replace('/sign-in');
  }

  function next() {
    if (isLast) {
      finish();
    } else {
      scrollRef.current?.scrollTo({ x: width * (index + 1), animated: true });
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.skipRow}>
        {!isLast ? <Button title="Skip" variant="ghost" onPress={finish} /> : null}
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
      >
        {SLIDES.map((slide) => (
          <View key={slide.title} style={[styles.slide, { width }]}>
            <View style={styles.iconOuter}>
              <View style={styles.iconInner}>
                <Ionicons name={slide.icon} size={56} color={colors.onPrimary} />
              </View>
            </View>
            <Text style={styles.title}>{slide.title}</Text>
            <Text style={styles.text}>{slide.text}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.dots}>
          {SLIDES.map((slide, i) => (
            <View key={slide.title} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
        <Button title={isLast ? 'Get started' : 'Next'} onPress={next} />
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    skipRow: { height: 56, alignItems: 'flex-end', paddingHorizontal: spacing.sm },
    slide: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.lg },
    iconOuter: {
      width: 180,
      height: 180,
      borderRadius: 90,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.xl,
    },
    iconInner: {
      width: 120,
      height: 120,
      borderRadius: 60,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: { fontSize: 26, fontWeight: '800', color: colors.text, textAlign: 'center' },
    text: { fontSize: 16, lineHeight: 24, color: colors.muted, textAlign: 'center' },
    footer: { padding: spacing.xl, gap: spacing.xl },
    dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
    dot: { width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.border },
    dotActive: { width: 24, backgroundColor: colors.primary },
  });
