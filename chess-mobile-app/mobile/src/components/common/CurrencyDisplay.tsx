// ============================================================
// CurrencyDisplay - Gold and Gems display with Top-up '+' Button
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SPACING, BORDER_RADIUS, FONT_SIZES, FONT_WEIGHTS } from '../../constants/theme';
import { COLORS as DARK_COLORS, LIGHT_COLORS } from '../../constants/arcane-colors';
import { formatCurrency } from '../../utils/formatCurrency';
import { TopUpModal } from './TopUpModal';
import { TopUpPackage } from '../../constants/topup';

interface CurrencyDisplayProps {
  gold: number;
  gems: number;
  compact?: boolean;
  isDark?: boolean;
  showAddGems?: boolean;
  onAddGems?: () => void;
}

export const CurrencyDisplay: React.FC<CurrencyDisplayProps> = ({
  gold,
  gems,
  compact = false,
  isDark = true,
  showAddGems = true,
  onAddGems,
}) => {
  const goldPulse = useRef(new Animated.Value(1)).current;
  const gemPulse = useRef(new Animated.Value(1)).current;
  const prevGold = useRef(gold);
  const prevGems = useRef(gems);
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);

  const [isTopUpVisible, setIsTopUpVisible] = useState(false);

  let navigation: any = null;
  try {
    navigation = useNavigation();
  } catch {}

  useEffect(() => {
    if (gold !== prevGold.current) {
      Animated.sequence([
        Animated.timing(goldPulse, { toValue: 1.3, duration: 200, useNativeDriver: true }),
        Animated.spring(goldPulse, { toValue: 1, useNativeDriver: true, tension: 200, friction: 10 }),
      ]).start();
      prevGold.current = gold;
    }
  }, [gold]);

  useEffect(() => {
    if (gems !== prevGems.current) {
      Animated.sequence([
        Animated.timing(gemPulse, { toValue: 1.3, duration: 200, useNativeDriver: true }),
        Animated.spring(gemPulse, { toValue: 1, useNativeDriver: true, tension: 200, friction: 10 }),
      ]).start();
      prevGems.current = gems;
    }
  }, [gems]);

  const handleAddPress = () => {
    if (onAddGems) {
      onAddGems();
    } else {
      setIsTopUpVisible(true);
    }
  };

  const handleSelectPackage = (pkg: TopUpPackage) => {
    setIsTopUpVisible(false);
    if (navigation && typeof navigation.navigate === 'function') {
      navigation.navigate('Payment', {
        packageId: pkg.id,
        packageName: pkg.name,
        gems: pkg.gems,
        bonusGems: pkg.bonusGems,
        price: pkg.price,
      });
    }
  };

  return (
    <>
      <View style={[styles.container, compact && styles.containerCompact]}>
        {/* Gold */}
        <Animated.View style={[styles.currencyItem, { transform: [{ scale: goldPulse }] }]}>
          <Text style={styles.goldIcon}>🪙</Text>
          <Text style={styles.goldText}>{formatCurrency(gold)}</Text>
        </Animated.View>

        <View style={styles.divider} />

        {/* Gems */}
        <View style={styles.gemWrapper}>
          <Animated.View style={[styles.currencyItem, { transform: [{ scale: gemPulse }] }]}>
            <Text style={styles.gemIcon}>💎</Text>
            <Text style={styles.gemText}>{formatCurrency(gems)}</Text>
          </Animated.View>

          {showAddGems && (
            <TouchableOpacity
              style={styles.addBtn}
              onPress={handleAddPress}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Nạp thêm kim cương"
            >
              <Text style={styles.addBtnText}>+</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <TopUpModal
        visible={isTopUpVisible}
        onClose={() => setIsTopUpVisible(false)}
        onSelectPackage={handleSelectPackage}
      />
    </>
  );
};

const makeStyles = (COLORS: typeof DARK_COLORS, isDark: boolean) => StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.backgroundCard,
    borderRadius: BORDER_RADIUS.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.sm,
  },
  containerCompact: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
  },
  currencyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  gemWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addBtn: {
    backgroundColor: isDark ? '#A855F7' : '#9333EA',
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.4,
    shadowRadius: 2,
    elevation: 2,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
    lineHeight: 16,
    textAlign: 'center',
  },
  goldIcon: {
    fontSize: 14,
  },
  gemIcon: {
    fontSize: 14,
  },
  goldText: {
    color: isDark ? '#FCD34D' : '#A16207',
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.bold,
  },
  gemText: {
    color: isDark ? '#C084FC' : '#7E22CE',
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.bold,
  },
  divider: {
    width: 1,
    height: 16,
    backgroundColor: COLORS.border,
  },
});
