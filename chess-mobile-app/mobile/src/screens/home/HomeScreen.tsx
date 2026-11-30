import React, { useMemo } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppIcon, AppIconName } from '../../components/common/AppIcon';
import { CurrencyDisplay } from '../../components/common/CurrencyDisplay';
import { ThemeToggleButton } from '../../components/common/ThemeToggleButton';
import { COLORS as DARK_COLORS, LIGHT_COLORS } from '../../constants/arcane-colors';
import { BORDER_RADIUS, FONT_FAMILIES, FONT_SIZES, SPACING } from '../../constants/theme';
import { BOT_LEVELS } from '../../constants/game';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';
import { useArcaneThemeStore } from '../../store/arcaneThemeStore';
import { useAuthStore } from '../../store/authStore';
import { usePlayerStore } from '../../store/playerStore';

const LOGO = require('../../assets/images/arcane-chess-logo.png');

type HomeNavigation = NativeStackNavigationProp<RootStackParamList>;
type Palette = typeof DARK_COLORS;

interface Shortcut {
  label: string;
  detail: string;
  icon: AppIconName;
  screen: keyof MainTabParamList;
}

const SHORTCUTS: Shortcut[] = [
  { label: 'Bảng xếp hạng', detail: 'ELO và mùa giải', icon: 'trophy', screen: 'Ranking' },
  { label: 'Lịch sử đấu', detail: 'Xem lại các ván', icon: 'history', screen: 'History' },
  { label: 'Bộ thẻ', detail: 'Chuẩn bị trước trận', icon: 'cards', screen: 'Cards' },
  { label: 'Cài đặt', detail: 'Máy chủ và giao diện', icon: 'settings', screen: 'Settings' },
];

export const HomeScreen: React.FC = () => {
  const navigation = useNavigation<HomeNavigation>();
  const isDark = useArcaneThemeStore(state => state.isDark);
  const colors: Palette = isDark ? DARK_COLORS : LIGHT_COLORS;
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const profile = usePlayerStore(state => state.profile);
  const stats = usePlayerStore(state => state.stats);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const isGuest = useAuthStore(state => state.isGuest);
  const username = useAuthStore(state => state.username);
  const exitGuestMode = useAuthStore(state => state.exitGuestMode);

  if (!profile || !stats) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centered]}>
        <Text style={styles.muted}>Đang chuẩn bị bàn cờ…</Text>
      </SafeAreaView>
    );
  }

  const displayName = username || profile.username || 'Kỳ thủ';
  const initial = displayName.trim().slice(0, 1).toUpperCase() || 'A';
  const totalGames = profile.wins + profile.losses + profile.draws;

  const openTab = (screen: keyof MainTabParamList) => {
    navigation.navigate('MainTabs', { screen });
  };

  const startPvp = () => {
    if (!isAuthenticated) {
      Alert.alert(
        'Đăng nhập để đấu PvP',
        'Chế độ online cần tài khoản để lưu xếp hạng và lịch sử trận.',
        [
          { text: 'Chơi với máy', onPress: () => navigation.navigate('GamePvE', { botId: BOT_LEVELS[0].id }) },
          { text: 'Đăng nhập', onPress: exitGuestMode },
        ],
      );
      return;
    }
    navigation.navigate('Matchmaking', {
      queueType: 'CASUAL',
      timeControlId: 'blitz',
      gameModeCode: 'STANDARD',
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.brand}>
            <Image source={LOGO} style={styles.logo} accessibilityLabel="Arcane Chess" />
            <Text style={styles.brandName}>ARCANE CHESS</Text>
          </View>
          <View style={styles.headerActions}>
            <ThemeToggleButton />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mở hồ sơ"
              onPress={() => openTab('Profile')}
              style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}
            >
              <Text style={styles.avatarText}>{initial}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.welcomeRow}>
          <View style={styles.welcomeCopy}>
            <Text style={styles.welcomeTitle}>Một ván mới đang chờ, {displayName}.</Text>
            <Text style={styles.welcomeSubtitle}>
              {isGuest ? 'Bạn đang chơi ở chế độ khách.' : `Cấp ${profile.level} · ${profile.rating.toLocaleString('vi-VN')} ELO`}
            </Text>
          </View>
          <CurrencyDisplay gold={profile.gold} gems={profile.gems} compact isDark={isDark} />
        </View>

        <View style={styles.playSection}>
          <View style={styles.playHeading}>
            <View>
              <Text style={styles.sectionTitle}>Vào trận</Text>
              <Text style={styles.sectionCopy}>Chọn cách chơi, không cần qua nhiều màn hình.</Text>
            </View>
            <AppIcon name="swords" size={28} color={colors.primary} />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tìm trận PvP nhanh"
            onPress={startPvp}
            style={({ pressed }) => [styles.primaryAction, pressed && styles.pressed]}
          >
            <View style={styles.primaryIcon}>
              <AppIcon name="people" size={24} color={colors.backgroundDark} />
            </View>
            <View style={styles.actionCopy}>
              <Text style={styles.primaryTitle}>Đấu nhanh PvP</Text>
              <Text style={styles.primarySubtitle}>{isAuthenticated ? 'Tìm đối thủ online · Blitz 3+2' : 'Đăng nhập để tìm đối thủ online'}</Text>
            </View>
            <AppIcon name="chevron" size={20} color={colors.backgroundDark} />
          </Pressable>

          <View style={styles.secondaryActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate('GamePvE', { botId: BOT_LEVELS[0].id })}
              style={({ pressed }) => [styles.secondaryAction, pressed && styles.pressed]}
            >
              <AppIcon name="bot" size={24} color={colors.accent} />
              <View style={styles.actionCopy}>
                <Text style={styles.secondaryTitle}>Chơi với máy</Text>
                <Text style={styles.secondarySubtitle}>Bắt đầu ngay, không cần mạng</Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate('GameLocal')}
              style={({ pressed }) => [styles.secondaryAction, pressed && styles.pressed]}
            >
              <AppIcon name="swords" size={24} color={colors.secondaryLight} />
              <View style={styles.actionCopy}>
                <Text style={styles.secondaryTitle}>Hai người</Text>
                <Text style={styles.secondarySubtitle}>Chung một thiết bị</Text>
              </View>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => openTab('Modes')}
            style={({ pressed }) => [styles.allModes, pressed && styles.pressed]}
          >
            <Text style={styles.allModesText}>Xem tất cả chế độ và phòng tùy chỉnh</Text>
            <AppIcon name="chevron" size={18} color={colors.primary} />
          </Pressable>
        </View>

        <View style={styles.statsStrip}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{profile.rating.toLocaleString('vi-VN')}</Text>
            <Text style={styles.statLabel}>ELO</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{totalGames}</Text>
            <Text style={styles.statLabel}>VÁN ĐẤU</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{stats.winRate.toFixed(0)}%</Text>
            <Text style={styles.statLabel}>TỈ LỆ THẮNG</Text>
          </View>
        </View>

        <View style={styles.shortcutSection}>
          <Text style={styles.sectionTitle}>Tiện ích</Text>
          <View style={styles.shortcutList}>
            {SHORTCUTS.map(item => (
              <Pressable
                key={item.screen}
                accessibilityRole="button"
                onPress={() => openTab(item.screen)}
                style={({ pressed }) => [styles.shortcutRow, pressed && styles.pressed]}
              >
                <View style={styles.shortcutIcon}>
                  <AppIcon name={item.icon} size={21} color={colors.primary} />
                </View>
                <View style={styles.actionCopy}>
                  <Text style={styles.shortcutTitle}>{item.label}</Text>
                  <Text style={styles.shortcutDetail}>{item.detail}</Text>
                </View>
                <AppIcon name="chevron" size={18} color={colors.textMuted} />
              </Pressable>
            ))}
          </View>
        </View>

        {isGuest && (
          <Pressable
            accessibilityRole="button"
            onPress={exitGuestMode}
            style={({ pressed }) => [styles.guestPrompt, pressed && styles.pressed]}
          >
            <AppIcon name="profile" size={22} color={colors.accent} />
            <View style={styles.actionCopy}>
              <Text style={styles.guestTitle}>Lưu tiến độ của bạn</Text>
              <Text style={styles.guestCopy}>Đăng nhập để chơi PvP và đồng bộ dữ liệu.</Text>
            </View>
            <AppIcon name="chevron" size={18} color={colors.accent} />
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: Palette) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  centered: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: SPACING.lg, paddingBottom: 104, gap: SPACING.xxl },
  header: { minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  logo: { width: 34, height: 34, borderRadius: 10 },
  brandName: { color: COLORS.primary, fontFamily: FONT_FAMILIES.semibold, fontSize: FONT_SIZES.md, letterSpacing: 0.4 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  avatar: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLORS.surfaceElevated,
  },
  avatarText: { color: COLORS.textPrimary, fontFamily: FONT_FAMILIES.bold, fontSize: FONT_SIZES.lg },
  welcomeRow: { gap: SPACING.md },
  welcomeCopy: { gap: SPACING.xs },
  welcomeTitle: { color: COLORS.textPrimary, fontFamily: FONT_FAMILIES.display, fontSize: 30, lineHeight: 35, letterSpacing: -0.35 },
  welcomeSubtitle: { color: COLORS.textSecondary, fontFamily: FONT_FAMILIES.body, fontSize: FONT_SIZES.md },
  playSection: { backgroundColor: COLORS.backgroundCard, borderRadius: BORDER_RADIUS.lg, padding: SPACING.lg, gap: SPACING.md },
  playHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { color: COLORS.textPrimary, fontFamily: FONT_FAMILIES.display, fontSize: FONT_SIZES.xxl },
  sectionCopy: { color: COLORS.textMuted, fontFamily: FONT_FAMILIES.body, fontSize: FONT_SIZES.sm, marginTop: 3 },
  primaryAction: {
    minHeight: 70, borderRadius: BORDER_RADIUS.md, backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md, flexDirection: 'row', alignItems: 'center', gap: SPACING.md,
  },
  primaryIcon: {
    width: 42, height: 42, borderRadius: 12, backgroundColor: COLORS.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },
  actionCopy: { flex: 1, minWidth: 0 },
  primaryTitle: { color: COLORS.backgroundDark, fontFamily: FONT_FAMILIES.bold, fontSize: FONT_SIZES.lg },
  primarySubtitle: { color: COLORS.backgroundDark, fontFamily: FONT_FAMILIES.body, opacity: 0.72, fontSize: FONT_SIZES.sm, marginTop: 3 },
  secondaryActions: { flexDirection: 'row', gap: SPACING.sm },
  secondaryAction: {
    flex: 1, minHeight: 104, borderRadius: BORDER_RADIUS.md, backgroundColor: COLORS.surface,
    padding: SPACING.md, justifyContent: 'space-between', gap: SPACING.sm,
  },
  secondaryTitle: { color: COLORS.textPrimary, fontFamily: FONT_FAMILIES.semibold, fontSize: FONT_SIZES.md },
  secondarySubtitle: { color: COLORS.textMuted, fontFamily: FONT_FAMILIES.body, fontSize: FONT_SIZES.xs, lineHeight: 17, marginTop: 2 },
  allModes: {
    minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: SPACING.sm,
  },
  allModesText: { color: COLORS.primary, fontFamily: FONT_FAMILIES.semibold, fontSize: FONT_SIZES.sm },
  statsStrip: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.md, paddingVertical: SPACING.md,
  },
  statItem: { flex: 1, alignItems: 'center', gap: 3 },
  statValue: { color: COLORS.textPrimary, fontFamily: FONT_FAMILIES.bold, fontSize: FONT_SIZES.lg },
  statLabel: { color: COLORS.textMuted, fontFamily: FONT_FAMILIES.semibold, fontSize: FONT_SIZES.xs },
  statDivider: { width: 1, height: 30, backgroundColor: COLORS.border },
  shortcutSection: { gap: SPACING.md },
  shortcutList: { backgroundColor: COLORS.backgroundCard, borderRadius: BORDER_RADIUS.lg, overflow: 'hidden' },
  shortcutRow: {
    minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: SPACING.md,
    paddingHorizontal: SPACING.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border,
  },
  shortcutIcon: {
    width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  shortcutTitle: { color: COLORS.textPrimary, fontFamily: FONT_FAMILIES.semibold, fontSize: FONT_SIZES.md },
  shortcutDetail: { color: COLORS.textMuted, fontFamily: FONT_FAMILIES.body, fontSize: FONT_SIZES.xs, marginTop: 2 },
  guestPrompt: {
    minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: SPACING.md,
    padding: SPACING.md, borderRadius: BORDER_RADIUS.md, backgroundColor: COLORS.accent + '14',
  },
  guestTitle: { color: COLORS.textPrimary, fontFamily: FONT_FAMILIES.semibold, fontSize: FONT_SIZES.md },
  guestCopy: { color: COLORS.textSecondary, fontFamily: FONT_FAMILIES.body, fontSize: FONT_SIZES.xs, marginTop: 2 },
  muted: { color: COLORS.textMuted, fontFamily: FONT_FAMILIES.body, fontSize: FONT_SIZES.md },
  pressed: { opacity: 0.72, transform: [{ scale: 0.985 }] },
});
