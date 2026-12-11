import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, EmptyState } from '@/components/ui';
import { useTheme } from '@/providers/ThemeProvider';

/** Shown when someone opens a link that does not match any screen. */
export default function NotFoundScreen() {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.background,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        gap: 8,
      }}
    >
      <EmptyState
        icon="compass-outline"
        title="Page not found"
        subtitle="This link does not lead anywhere. It may be old or mistyped."
      />
      <Button title="Go to the home page" onPress={() => router.replace('/')} />
    </View>
  );
}
