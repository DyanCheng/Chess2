// ============================================================
// TopUpModal - Modal displaying diamond top-up packages
// ============================================================

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
} from 'react-native';
import { COLORS as DARK_COLORS, LIGHT_COLORS } from '../../constants/arcane-colors';
import { SPACING, BORDER_RADIUS, FONT_SIZES, FONT_WEIGHTS } from '../../constants/theme';
import { TOP_UP_PACKAGES, TopUpPackage } from '../../constants/topup';
import { useArcaneThemeStore } from '../../store/arcaneThemeStore';

interface TopUpModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectPackage: (pkg: TopUpPackage) => void;
}

export const TopUpModal: React.FC<TopUpModalProps> = ({
  visible,
  onClose,
  onSelectPackage,
}) => {
  const isDark = useArcaneThemeStore(s => s.isDark);
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={[styles.modalCard, { backgroundColor: colors.backgroundCard, borderColor: colors.border }]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <Text style={styles.headerIcon}>💎</Text>
              <View>
                <Text style={[styles.title, { color: colors.textPrimary }]}>Nạp Kim Cương</Text>
                <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Chọn mức nạp để nhận ngay ưu đãi</Text>
              </View>
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: colors.surface }]}
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Đóng"
            >
              <Text style={[styles.closeBtnText, { color: colors.textSecondary }]}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* List of packages */}
          <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
            <View style={styles.packageGrid}>
              {TOP_UP_PACKAGES.map((pkg) => {
                const totalGems = pkg.gems + pkg.bonusGems;
                return (
                  <TouchableOpacity
                    key={pkg.id}
                    style={[
                      styles.packageCard,
                      {
                        backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#F3F4F6',
                        borderColor: pkg.isPopular ? colors.primary : colors.border,
                      },
                      pkg.isPopular && styles.packageCardPopular,
                    ]}
                    onPress={() => onSelectPackage(pkg)}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                  >
                    {pkg.badge && (
                      <View style={[styles.badge, { backgroundColor: pkg.isPopular ? '#EF4444' : '#8B5CF6' }]}>
                        <Text style={styles.badgeText}>{pkg.badge}</Text>
                      </View>
                    )}

                    <Text style={styles.packageIcon}>{pkg.icon}</Text>
                    
                    <Text style={[styles.packageName, { color: colors.textPrimary }]} numberOfLines={1}>
                      {pkg.name}
                    </Text>

                    <View style={styles.gemAmountRow}>
                      <Text style={[styles.gemAmount, { color: colors.textPrimary }]}>
                        {totalGems.toLocaleString('vi-VN')}
                      </Text>
                      <Text style={styles.gemSymbol}>💎</Text>
                    </View>

                    {pkg.bonusGems > 0 && (
                      <Text style={styles.bonusText}>
                        ({pkg.gems} + {pkg.bonusGems} tặng thêm)
                      </Text>
                    )}

                    <View style={[styles.priceTag, { backgroundColor: colors.primary }]}>
                      <Text style={styles.priceText}>{pkg.priceFormatted}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          {/* Bottom Note */}
          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textMuted }]}>
              🔒 Thanh toán an toàn tự động 24/7 qua SePay VietQR
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(5, 3, 10, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.md,
    zIndex: 99999,
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '90%',
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1.5,
    padding: SPACING.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  headerIcon: {
    fontSize: 28,
  },
  title: {
    fontSize: FONT_SIZES.lg,
    fontWeight: FONT_WEIGHTS.bold,
  },
  subtitle: {
    fontSize: FONT_SIZES.xs,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  scrollView: {
    maxHeight: 460,
  },
  packageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    justifyContent: 'space-between',
    paddingVertical: SPACING.xs,
  },
  packageCard: {
    width: '48%',
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1.5,
    padding: SPACING.md,
    alignItems: 'center',
    position: 'relative',
    marginBottom: SPACING.xs,
  },
  packageCardPopular: {
    borderWidth: 2,
    shadowColor: '#C8AA6E',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  badge: {
    position: 'absolute',
    top: -8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    zIndex: 2,
  },
  badgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  packageIcon: {
    fontSize: 32,
    marginBottom: SPACING.xs,
  },
  packageName: {
    fontSize: FONT_SIZES.sm,
    fontWeight: FONT_WEIGHTS.semibold,
    marginBottom: 4,
    textAlign: 'center',
  },
  gemAmountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  gemAmount: {
    fontSize: FONT_SIZES.xl,
    fontWeight: FONT_WEIGHTS.extrabold,
  },
  gemSymbol: {
    fontSize: 16,
  },
  bonusText: {
    fontSize: 11,
    color: '#10B981',
    fontWeight: '600',
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  priceTag: {
    width: '100%',
    paddingVertical: 8,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    marginTop: SPACING.xs,
  },
  priceText: {
    color: '#FFF',
    fontSize: FONT_SIZES.sm,
    fontWeight: FONT_WEIGHTS.bold,
  },
  footer: {
    marginTop: SPACING.md,
    paddingTop: SPACING.sm,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 11,
    textAlign: 'center',
  },
});
