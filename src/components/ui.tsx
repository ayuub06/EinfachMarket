import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { radius, spacing, type ThemeColors } from '@/constants/theme';
import { useStyles, useTheme } from '@/providers/ThemeProvider';

export type IconName = keyof typeof Ionicons.glyphMap;

// Animations run on the native thread on phones; the browser does not support that.
const useNativeDriver = Platform.OS !== 'web';

/** A pressable that shrinks slightly while held, for a tactile feel. */
export function PressableScale({
  children,
  onPress,
  disabled,
  style,
  hitSlop,
}: {
  children: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  hitSlop?: number;
}) {
  const [scale] = useState(() => new Animated.Value(1));

  function animateTo(value: number) {
    Animated.spring(scale, { toValue: value, useNativeDriver, speed: 40, bounciness: 6 }).start();
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={hitSlop}
      onPressIn={() => animateTo(0.96)}
      onPressOut={() => animateTo(1)}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'outline' | 'danger' | 'ghost';
  icon?: IconName;
};

export function Button({ title, onPress, loading, disabled, variant = 'primary', icon }: ButtonProps) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const isOff = disabled || loading;
  const textColor =
    variant === 'outline' || variant === 'ghost'
      ? colors.primary
      : variant === 'danger'
        ? '#FFFFFF'
        : colors.onPrimary;

  return (
    <PressableScale
      onPress={onPress}
      disabled={isOff}
      style={[
        styles.button,
        variant === 'outline' && styles.buttonOutline,
        variant === 'ghost' && styles.buttonGhost,
        variant === 'danger' && styles.buttonDanger,
        isOff && { opacity: 0.55 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <View style={styles.buttonContent}>
          {icon ? <Ionicons name={icon} size={18} color={textColor} /> : null}
          <Text style={[styles.buttonText, { color: textColor }]}>{title}</Text>
        </View>
      )}
    </PressableScale>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  return (
    <View style={{ gap: spacing.xs + 2 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.muted}
        {...props}
        style={[styles.input, props.multiline && styles.inputMultiline, props.style]}
      />
    </View>
  );
}

type ChipProps = { label: string; selected: boolean; onPress: () => void; icon?: IconName };

export function Chip({ label, selected, onPress, icon }: ChipProps) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const color = selected ? colors.onPrimary : colors.text;
  return (
    <PressableScale onPress={onPress} style={[styles.chip, selected && styles.chipSelected]}>
      {icon ? <Ionicons name={icon} size={15} color={color} /> : null}
      <Text style={[styles.chipText, { color }]}>{label}</Text>
    </PressableScale>
  );
}

export function Avatar({ name, size = 46 }: { name: string; size?: number }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: colors.onPrimary, fontSize: size * 0.42, fontWeight: '700' }}>
        {(name.trim().charAt(0) || '?').toUpperCase()}
      </Text>
    </View>
  );
}

/** A grey block that gently pulses while content is loading. */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const [opacity] = useState(() => new Animated.Value(0.5));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[{ backgroundColor: colors.skeleton, borderRadius: radius.md, opacity }, style]}
    />
  );
}

export function EmptyState({
  title,
  subtitle,
  icon = 'file-tray-outline',
}: {
  title: string;
  subtitle?: string;
  icon?: IconName;
}) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={30} color={colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.emptySubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function Centered({ children }: { children: ReactNode }) {
  const styles = useStyles(makeStyles);
  return <View style={styles.centered}>{children}</View>;
}

export function Loader() {
  const { colors } = useTheme();
  return (
    <Centered>
      <ActivityIndicator color={colors.primary} size="large" />
    </Centered>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    button: {
      backgroundColor: colors.primary,
      borderRadius: radius.lg,
      paddingVertical: 15,
      paddingHorizontal: spacing.lg,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: colors.primary,
    },
    buttonOutline: { backgroundColor: 'transparent' },
    buttonGhost: { backgroundColor: 'transparent', borderColor: 'transparent' },
    buttonDanger: { backgroundColor: colors.danger, borderColor: colors.danger },
    buttonContent: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    buttonText: { fontWeight: '700', fontSize: 16 },
    label: { fontSize: 13, fontWeight: '600', color: colors.muted },
    input: {
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.lg,
      paddingVertical: 13,
      fontSize: 16,
      color: colors.text,
    },
    inputMultiline: { minHeight: 110, textAlignVertical: 'top' },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: radius.pill,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { fontSize: 14, fontWeight: '600' },
    empty: { alignItems: 'center', padding: spacing.xxl, gap: spacing.sm },
    emptyIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    emptyTitle: { fontSize: 17, fontWeight: '700', color: colors.text, textAlign: 'center' },
    emptySubtitle: { fontSize: 14, color: colors.muted, textAlign: 'center', lineHeight: 20 },
    centered: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
      backgroundColor: colors.background,
    },
  });
