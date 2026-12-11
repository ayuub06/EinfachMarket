// Two palettes with the same keys. Screens read colors through useTheme(),
// so switching between light and dark needs no other change.

export const lightColors = {
  primary: '#4F46E5',
  primarySoft: '#EEF2FF',
  onPrimary: '#FFFFFF',
  accent: '#F59E0B',
  background: '#F5F6FA',
  card: '#FFFFFF',
  input: '#FFFFFF',
  text: '#0F172A',
  muted: '#64748B',
  border: '#E2E8F0',
  danger: '#DC2626',
  success: '#16A34A',
  bubbleMine: '#4F46E5',
  bubbleTheirs: '#E9ECF3',
  skeleton: '#E2E8F0',
  overlay: 'rgba(15, 23, 42, 0.6)',
};

export type ThemeColors = typeof lightColors;

export const darkColors: ThemeColors = {
  primary: '#6366F1',
  primarySoft: '#1E1B4B',
  onPrimary: '#FFFFFF',
  accent: '#FBBF24',
  background: '#0B0F1A',
  card: '#151B2B',
  input: '#1B2336',
  text: '#F1F5F9',
  muted: '#94A3B8',
  border: '#242D42',
  danger: '#F87171',
  success: '#4ADE80',
  bubbleMine: '#6366F1',
  bubbleTheirs: '#1F2940',
  skeleton: '#1F2940',
  overlay: 'rgba(0, 0, 0, 0.65)',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 };

export const shadow = {
  card: { boxShadow: '0px 4px 14px rgba(15, 23, 42, 0.08)' },
  floating: { boxShadow: '0px 8px 24px rgba(15, 23, 42, 0.18)' },
};
