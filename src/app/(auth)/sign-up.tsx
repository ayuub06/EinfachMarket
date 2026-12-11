import { Link, router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Field } from '@/components/ui';
import { spacing, type ThemeColors } from '@/constants/theme';
import { SCHOOL_EMAIL_DOMAIN } from '@/lib/config';
import { errorText, notify } from '@/lib/dialog';
import { supabase } from '@/lib/supabase';
import { useStyles } from '@/providers/ThemeProvider';

export default function SignUpScreen() {
  const styles = useStyles(makeStyles);
  const [fullName, setFullName] = useState('');
  const [campus, setCampus] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function signUp() {
    const cleanEmail = email.trim().toLowerCase();

    if (SCHOOL_EMAIL_DOMAIN && !cleanEmail.endsWith(`@${SCHOOL_EMAIL_DOMAIN}`)) {
      notify('School email required', `Please use your @${SCHOOL_EMAIL_DOMAIN} address.`);
      return;
    }
    if (password.length < 8) {
      notify('Password too short', 'Use at least 8 characters.');
      return;
    }

    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: { data: { full_name: fullName.trim(), campus: campus.trim() } },
    });
    setLoading(false);

    if (error) {
      notify('Could not create account', errorText(error));
      return;
    }
    // With email confirmation on, there is no session until the link is clicked.
    if (!data.session) {
      notify('Check your inbox', 'Open the confirmation link we sent you, then sign in.');
      router.replace('/sign-in');
    }
  }

  const canSubmit = fullName.trim() && email.trim() && password;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={{ gap: spacing.xs }}>
            <Text style={styles.title}>Create your account</Text>
            <Text style={styles.subtitle}>It takes less than a minute.</Text>
          </View>

          <Field
            label="Full name"
            value={fullName}
            onChangeText={setFullName}
            autoComplete="name"
            placeholder="Your name"
          />
          <Field
            label="Campus"
            value={campus}
            onChangeText={setCampus}
            placeholder="Which campus are you on?"
          />
          <Field
            label="School email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder={SCHOOL_EMAIL_DOMAIN ? `you@${SCHOOL_EMAIL_DOMAIN}` : 'you@school.edu'}
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            placeholder="At least 8 characters"
          />

          <Button title="Create account" onPress={signUp} loading={loading} disabled={!canSubmit} />

          <Text style={styles.legal}>
            By creating an account you agree to our{' '}
            <Link href="/legal" style={styles.linkStrong}>
              terms and privacy policy
            </Link>
            .
          </Text>

          <Link href="/sign-in" style={styles.link}>
            Already have an account? <Text style={styles.linkStrong}>Sign in</Text>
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
    title: { fontSize: 30, fontWeight: '800', color: colors.text },
    subtitle: { fontSize: 16, color: colors.muted, marginBottom: spacing.sm },
    link: { color: colors.muted, textAlign: 'center', fontSize: 15, padding: spacing.sm },
    linkStrong: { color: colors.primary, fontWeight: '700' },
    legal: { color: colors.muted, textAlign: 'center', fontSize: 13, lineHeight: 19 },
  });
