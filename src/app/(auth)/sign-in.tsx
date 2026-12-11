import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Field } from '@/components/ui';
import { radius, spacing, type ThemeColors } from '@/constants/theme';
import { errorText, notify } from '@/lib/dialog';
import { supabase } from '@/lib/supabase';
import { useStyles, useTheme } from '@/providers/ThemeProvider';

export default function SignInScreen() {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function signIn() {
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    setLoading(false);
    if (error) notify('Could not sign in', errorText(error));
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.logo}>
            <Ionicons name="storefront" size={34} color={colors.onPrimary} />
          </View>
          <View style={{ gap: spacing.xs }}>
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>Sign in to buy and sell on your campus.</Text>
          </View>

          <Field
            label="School email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="you@school.edu"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password"
            placeholder="Your password"
            onSubmitEditing={signIn}
          />

          <Button
            title="Sign in"
            onPress={signIn}
            loading={loading}
            disabled={!email || !password}
          />

          <Link href="/sign-up" style={styles.link}>
            No account yet? <Text style={styles.linkStrong}>Create one</Text>
          </Link>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    container: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.lg },
    logo: {
      width: 68,
      height: 68,
      borderRadius: radius.xl,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    title: { fontSize: 30, fontWeight: '800', color: colors.text },
    subtitle: { fontSize: 16, color: colors.muted, marginBottom: spacing.sm },
    link: { color: colors.muted, textAlign: 'center', fontSize: 15, padding: spacing.sm },
    linkStrong: { color: colors.primary, fontWeight: '700' },
  });
