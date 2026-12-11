import { Ionicons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/providers/ThemeProvider';

const VALUES = [1, 2, 3, 4, 5];

/** Shows a rating out of five. Pass onChange to let the user pick one. */
export function Stars({
  rating,
  size = 16,
  onChange,
}: {
  rating: number;
  size?: number;
  onChange?: (rating: number) => void;
}) {
  const { colors } = useTheme();

  return (
    <View style={{ flexDirection: 'row', gap: onChange ? 8 : 2 }}>
      {VALUES.map((value) => {
        const name =
          rating >= value ? 'star' : rating >= value - 0.5 ? 'star-half' : 'star-outline';
        const star = <Ionicons name={name} size={size} color={colors.accent} />;
        return onChange ? (
          <Pressable key={value} onPress={() => onChange(value)} hitSlop={6}>
            {star}
          </Pressable>
        ) : (
          <View key={value}>{star}</View>
        );
      })}
    </View>
  );
}
