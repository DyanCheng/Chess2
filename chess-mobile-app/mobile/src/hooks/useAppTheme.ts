import { useMemo } from 'react';
import { COLORS as DARK_COLORS, LIGHT_COLORS } from '../constants/arcane-colors';
import { useArcaneThemeStore } from '../store/arcaneThemeStore';

export type AppPalette = typeof DARK_COLORS;

export function useAppTheme() {
  const isDark = useArcaneThemeStore(state => state.isDark);
  const toggleTheme = useArcaneThemeStore(state => state.toggleTheme);
  const colors: AppPalette = isDark ? DARK_COLORS : LIGHT_COLORS;
  const legacyColors = useMemo(() => ({
    ...DARK_COLORS,
    ...colors,
    primary: colors.secondary,
    primaryLight: colors.secondaryLight,
    primaryDark: colors.secondary,
    primaryGlow: colors.secondary + '66',
    accent: colors.primary,
    accentLight: colors.primaryLight,
    accentDark: colors.primaryDark,
    accentGlow: colors.primary + '66',
    bgDark: colors.background,
    bgCard: colors.backgroundCard,
    bgCardLight: colors.backgroundCardLight,
    bgOverlay: isDark ? 'rgba(8,8,14,0.84)' : 'rgba(248,249,253,0.86)',
    bgGlass: colors.backgroundCard + (isDark ? 'E8' : 'F2'),
    surfaceBorder: colors.border,
    boardHighlight: colors.primary + '70',
    boardValidMove: colors.accentGreen + '99',
    boardLastMove: colors.primary + '55',
    boardCheck: colors.accentRed + '80',
    success: colors.accentGreen,
    successGlow: colors.accentGreen + '55',
    danger: colors.accentRed,
    dangerGlow: colors.accentRed + '55',
    warning: colors.primary,
    info: colors.accentBlue,
    hpFull: colors.accentGreen,
    hpMedium: colors.primary,
    hpLow: colors.accentRed,
    hpShield: colors.accentBlue,
    rarityCommon: colors.textMuted,
    rarityRare: colors.accentBlue,
    rarityEpic: colors.secondary,
    rarityLegendary: colors.primary,
    gold: colors.primary,
    gems: colors.secondary,
    white: '#FFFFFF',
    black: '#08080E',
    transparent: 'transparent',
    boardLight: isDark ? '#C9A96E' : '#F0E2C3',
    boardDark: isDark ? '#8B6D3F' : '#B88B54',
  }), [colors, isDark]);

  return { isDark, colors, legacyColors, toggleTheme };
}