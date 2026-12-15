import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import { THEME } from './theme';

interface Props {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  style?: ViewStyle;
  testID?: string;
  /** 小さい画面用（文字を小さくする）。 */
  compact?: boolean;
}

export function BigButton({ label, onPress, variant = 'primary', disabled, style, testID, compact }: Props) {
  const primary = variant === 'primary';
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        primary ? styles.primary : styles.secondary,
        disabled && styles.disabled,
        pressed && !disabled && { transform: [{ translateY: 2 }], opacity: 0.9 },
        style,
      ]}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.label, primary ? styles.labelPrimary : styles.labelSecondary, primary && styles.big, compact && (primary ? styles.bigCompact : styles.small)]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  primary: {
    backgroundColor: THEME.primary,
    borderBottomWidth: 4,
    borderBottomColor: THEME.primaryDark,
  },
  secondary: {
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#d1d5db',
  },
  disabled: {
    backgroundColor: '#f3f4f6',
    borderColor: '#e5e7eb',
  },
  label: { fontWeight: '800' },
  labelPrimary: { color: '#ffffff' },
  labelSecondary: { color: THEME.text, fontSize: 16 },
  big: { fontSize: 22 },
  bigCompact: { fontSize: 19 },
  small: { fontSize: 14 },
});
