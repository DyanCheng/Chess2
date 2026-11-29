import React from 'react';
import { Pressable, StyleProp, ViewStyle } from 'react-native';
import { BORDER_RADIUS } from '../../constants/arcane-theme';
import { AppIcon } from './AppIcon';
import { useAppTheme } from '../../hooks/useAppTheme';

type Props = { style?: StyleProp<ViewStyle>; size?: number };

export const ThemeToggleButton: React.FC<Props> = ({ style, size = 20 }) => {
  const { isDark, colors, toggleTheme } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
      accessibilityState={{ selected: isDark }}
      onPress={toggleTheme}
      hitSlop={8}
      style={({ pressed }) => [{
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: BORDER_RADIUS.full,
        backgroundColor: colors.backgroundCard,
        borderWidth: 1,
        borderColor: colors.border,
        opacity: pressed ? 0.72 : 1,
        transform: [{ scale: pressed ? 0.96 : 1 }],
      }, style]}
    >
      <AppIcon name={isDark ? 'sun' : 'moon'} size={size} color={colors.primary} />
    </Pressable>
  );
};