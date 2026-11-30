import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon } from '../../components/common/AppIcon';
import { ThemeToggleButton } from '../../components/common/ThemeToggleButton';
import { RoomManagerModal } from '../../components/game/RoomManagerModal';
import { COLORS, LIGHT_COLORS } from '../../constants/arcane-colors';
import { BOT_LEVELS } from '../../constants/game';
import { BORDER_RADIUS, FONT_FAMILIES, FONT_SIZES, SPACING } from '../../constants/theme';
import { apiService, RankScreenData } from '../../services/api/apiService';
import { useArcaneThemeStore } from '../../store/arcaneThemeStore';
import { useAuthStore } from '../../store/authStore';

type MatchmakingNavigationOptions = {
  queueType: 'RANKED' | 'CASUAL';
  timeControlId: string;
  gameModeCode: string;
};

type RoomGameNavigationOptions = {
  gameId: string;
  color: 'w' | 'b';
  opponentId: string;
  playerId: string;
};

type Palette = typeof COLORS;

const TIME_CONTROLS = [
  { id: 'bullet', label: 'Nhanh', time: '1 + 0' },
  { id: 'blitz', label: 'Blitz', time: '3 + 2' },
  { id: 'rapid', label: 'Suy nghĩ', time: '10 + 0' },
];

const BOT_CHOICES = BOT_LEVELS.slice(0, 4);

const ModesScreen = ({
  onNavigate,
}: {
  onNavigate?: (id: string, params?: MatchmakingNavigationOptions | RoomGameNavigationOptions) => void;
}) => {
  const isDark = useArcaneThemeStore(state => state.isDark);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const username = useAuthStore(state => state.username);
  const colors: Palette = isDark ? COLORS : LIGHT_COLORS;
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [rank, setRank] = useState<RankScreenData | null>(null);
  const [rankLoading, setRankLoading] = useState(false);
  const [rankError, setRankError] = useState<string | null>(null);
  const [selectedTimeControl, setSelectedTimeControl] = useState('blitz');
  const [selectedBotIndex, setSelectedBotIndex] = useState(1);
  const [roomVisible, setRoomVisible] = useState(false);
  const mountedRef = useRef(false);
  const rankRequestRef = useRef(0);

  const loadRank = useCallback(async () => {
    const requestId = ++rankRequestRef.current;
    if (!isAuthenticated) {
      setRank(null);
      setRankError(null);
      setRankLoading(false);
      return;
    }

    setRankLoading(true);
    setRankError(null);
    const response = await apiService.getMyRank();
    if (!mountedRef.current || requestId !== rankRequestRef.current) return;

    if (response.error || !response.data) {
      setRank(null);
      setRankError(response.error || 'Chưa tải được xếp hạng.');
    } else {
      setRank(response.data);
    }
    setRankLoading(false);
  }, [isAuthenticated]);

  useEffect(() => {
    mountedRef.current = true;
    void loadRank();
    return () => {
      mountedRef.current = false;
    };
  }, [loadRank]);

  const wins = rank?.rank.wins ?? 0;
  const losses = rank?.rank.losses ?? 0;
  const draws = rank?.rank.draws ?? 0;
  const totalGames = wins + losses + draws;
  const winRate = totalGames > 0 ? `${Math.round((wins / totalGames) * 100)}%` : '—';
  const displayName = isAuthenticated ? username || 'Kỳ thủ' : 'Khách';
  const initials = displayName.trim().slice(0, 2).toUpperCase() || 'AC';

  const startOnline = (queueType: 'RANKED' | 'CASUAL') => {
    if (!isAuthenticated) {
      onNavigate?.('login');
      return;
    }
    if (queueType === 'RANKED' && !rank) {
      void loadRank();
      return;
    }
    onNavigate?.('matchmaking', {
      queueType,
      timeControlId: selectedTimeControl,
      gameModeCode: 'STANDARD',
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />

      <View style={styles.header}>
        <View style={styles.brand}>
          <View style={styles.brandMark}>
            <Text style={styles.brandLetter}>A</Text>
          </View>
          <Text style={styles.brandName}>Arcane Chess</Text>
        </View>
        <View style={styles.headerActions}>
          <ThemeToggleButton />
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Chọn nhịp.{`\n`}Vào bàn cờ.</Text>
          <Text style={styles.heroCopy}>
            Cờ tiêu chuẩn, luật rõ ràng. Chọn tốc độ phù hợp rồi bắt đầu.
          </Text>
        </View>

        <View style={styles.rankStrip}>
          <View style={styles.rankIdentity}>
            <View style={styles.rankIcon}>
              <AppIcon name="crown" size={21} color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.rankName} numberOfLines={1}>
                {rankLoading ? 'Đang cập nhật…' : rank?.rank.tier.name ?? (isAuthenticated ? 'Chưa có hạng' : 'Chơi thử')}
              </Text>
              <Text style={styles.rankCaption} numberOfLines={1}>
                {rank ? `${rank.season.name} · ${rank.rank.rankPoints.toLocaleString('vi-VN')} điểm` : 'Đăng nhập để lưu xếp hạng'}
              </Text>
            </View>
          </View>
          <View style={styles.rankMetrics}>
            <View style={styles.metric}>
              <Text style={styles.metricValue}>{totalGames || '—'}</Text>
              <Text style={styles.metricLabel}>Ván</Text>
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricValue}>{winRate}</Text>
              <Text style={styles.metricLabel}>Thắng</Text>
            </View>
          </View>
        </View>

        {rankError && (
          <Pressable
            accessibilityRole="button"
            onPress={() => void loadRank()}
            style={({ pressed }) => [styles.errorRow, pressed && styles.pressed]}
          >
            <Text style={styles.errorText}>{rankError}</Text>
            <Text style={styles.retryText}>Thử lại</Text>
          </Pressable>
        )}

        <View style={styles.onlineSection}>
          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionTitle}>Đấu online</Text>
              <Text style={styles.sectionCopy}>Ghép trận cờ tiêu chuẩn theo thời gian bạn chọn.</Text>
            </View>
            <AppIcon name="people" size={24} color={colors.accent} />
          </View>

          <View style={styles.timeRow}>
            {TIME_CONTROLS.map(control => {
              const active = selectedTimeControl === control.id;
              return (
                <Pressable
                  key={control.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setSelectedTimeControl(control.id)}
                  style={({ pressed }) => [
                    styles.timeChoice,
                    active && styles.timeChoiceActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.timeLabel, active && styles.timeLabelActive]}>{control.label}</Text>
                  <Text style={[styles.timeValue, active && styles.timeValueActive]}>{control.time}</Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={rankLoading}
            onPress={() => startOnline('RANKED')}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, rankLoading && styles.disabled]}
          >
            {rankLoading ? (
              <ActivityIndicator size="small" color={colors.backgroundDark} />
            ) : (
              <>
                <Text style={styles.primaryButtonText}>
                  {!isAuthenticated ? 'Đăng nhập để đấu hạng' : rank ? 'Tìm trận xếp hạng' : 'Tải lại xếp hạng'}
                </Text>
                <AppIcon name="chevron" size={19} color={colors.backgroundDark} />
              </>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => startOnline('CASUAL')}
            style={({ pressed }) => [styles.textButton, pressed && styles.pressed]}
          >
            <Text style={styles.textButtonLabel}>Đấu thường · không tính điểm</Text>
          </Pressable>
        </View>

        <View style={styles.practiceSection}>
          <Text style={styles.sectionTitle}>Tập theo cách của bạn</Text>
          <Text style={styles.sectionCopy}>Chọn một đối thủ máy, hoặc đặt điện thoại giữa hai người.</Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.botChoices}
          >
            {BOT_CHOICES.map((bot, index) => {
              const active = selectedBotIndex === index;
              return (
                <Pressable
                  key={bot.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setSelectedBotIndex(index)}
                  style={({ pressed }) => [styles.botChoice, active && styles.botChoiceActive, pressed && styles.pressed]}
                >
                  <Text style={[styles.botName, active && styles.botNameActive]}>{bot.name}</Text>
                  <Text style={[styles.botRating, active && styles.botRatingActive]}>{bot.rating} ELO</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.practiceActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => onNavigate?.(`bot:${selectedBotIndex + 1}`)}
              style={({ pressed }) => [styles.tonalButton, pressed && styles.pressed]}
            >
              <AppIcon name="bot" size={21} color={colors.accent} />
              <Text style={styles.tonalButtonText}>Chơi với máy</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => onNavigate?.('local-game')}
              style={({ pressed }) => [styles.outlineButton, pressed && styles.pressed]}
            >
              <AppIcon name="swords" size={21} color={colors.textPrimary} />
              <Text style={styles.outlineButtonText}>Hai người</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.friendRow}>
          <View style={styles.friendCopy}>
            <Text style={styles.friendTitle}>Một bàn cờ cho nhóm bạn</Text>
            <Text style={styles.friendDescription}>Tạo phòng riêng hoặc nhập mã để đấu từ xa.</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => isAuthenticated ? setRoomVisible(true) : onNavigate?.('login')}
            style={({ pressed }) => [styles.roomButton, pressed && styles.pressed]}
          >
            <AppIcon name="plus" size={18} color={colors.backgroundDark} />
            <Text style={styles.roomButtonText}>{isAuthenticated ? 'Mở phòng' : 'Đăng nhập'}</Text>
          </Pressable>
        </View>

        <View style={styles.bottomSpace} />
      </ScrollView>

      <RoomManagerModal
        visible={roomVisible}
        onClose={() => setRoomVisible(false)}
        onGameStart={params => {
          setRoomVisible(false);
          onNavigate?.('room-game', params);
        }}
      />
    </SafeAreaView>
  );
};

const makeStyles = (colors: Palette) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  brandMark: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  brandLetter: { color: colors.backgroundDark, fontFamily: FONT_FAMILIES.display, fontSize: 22 },
  brandName: { color: colors.textPrimary, fontFamily: FONT_FAMILIES.semibold, fontSize: FONT_SIZES.md },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceElevated,
  },
  avatarText: { color: colors.textPrimary, fontFamily: FONT_FAMILIES.bold, fontSize: FONT_SIZES.sm },
  content: { paddingHorizontal: SPACING.lg, paddingBottom: 96 },
  hero: { paddingTop: SPACING.xl, paddingBottom: SPACING.xxl, gap: SPACING.md },
  heroTitle: {
    maxWidth: 320,
    color: colors.textPrimary,
    fontFamily: FONT_FAMILIES.display,
    fontSize: 38,
    lineHeight: 42,
    letterSpacing: -0.6,
  },
  heroCopy: {
    maxWidth: 340,
    color: colors.textSecondary,
    fontFamily: FONT_FAMILIES.body,
    fontSize: FONT_SIZES.md,
    lineHeight: 22,
  },
  rankStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginBottom: SPACING.xxl,
    gap: SPACING.md,
  },
  rankIdentity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  rankIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary + '16',
  },
  rankName: { color: colors.textPrimary, fontFamily: FONT_FAMILIES.semibold, fontSize: FONT_SIZES.md },
  rankCaption: { color: colors.textMuted, fontFamily: FONT_FAMILIES.body, fontSize: FONT_SIZES.xs, marginTop: 2 },
  rankMetrics: { flexDirection: 'row', gap: SPACING.lg },
  metric: { alignItems: 'flex-end', gap: 2 },
  metricValue: { color: colors.textPrimary, fontFamily: FONT_FAMILIES.bold, fontSize: FONT_SIZES.md },
  metricLabel: { color: colors.textMuted, fontFamily: FONT_FAMILIES.medium, fontSize: FONT_SIZES.xs },
  errorRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.lg,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: colors.accentRed + '12',
  },
  errorText: { flex: 1, color: colors.accentRed, fontFamily: FONT_FAMILIES.body, fontSize: FONT_SIZES.sm },
  retryText: { color: colors.accentRed, fontFamily: FONT_FAMILIES.bold, fontSize: FONT_SIZES.sm },
  onlineSection: {
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg,
    backgroundColor: colors.backgroundCard,
    marginBottom: SPACING.xxxl,
    gap: SPACING.lg,
  },
  sectionHeading: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: SPACING.md },
  sectionTitle: { color: colors.textPrimary, fontFamily: FONT_FAMILIES.display, fontSize: FONT_SIZES.xxl, lineHeight: 28 },
  sectionCopy: {
    maxWidth: 330,
    color: colors.textMuted,
    fontFamily: FONT_FAMILIES.body,
    fontSize: FONT_SIZES.sm,
    lineHeight: 19,
    marginTop: 4,
  },
  timeRow: { flexDirection: 'row', gap: SPACING.sm },
  timeChoice: {
    flex: 1,
    minHeight: 64,
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: colors.surface,
  },
  timeChoiceActive: { backgroundColor: colors.primary },
  timeLabel: { color: colors.textSecondary, fontFamily: FONT_FAMILIES.semibold, fontSize: FONT_SIZES.sm },
  timeLabelActive: { color: colors.backgroundDark },
  timeValue: { color: colors.textMuted, fontFamily: FONT_FAMILIES.medium, fontSize: FONT_SIZES.xs, marginTop: 3 },
  timeValueActive: { color: colors.backgroundDark, opacity: 0.72 },
  primaryButton: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: colors.primary,
  },
  primaryButtonText: { color: colors.backgroundDark, fontFamily: FONT_FAMILIES.bold, fontSize: FONT_SIZES.md },
  textButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  textButtonLabel: { color: colors.textSecondary, fontFamily: FONT_FAMILIES.semibold, fontSize: FONT_SIZES.sm },
  practiceSection: { marginBottom: SPACING.xxxl },
  botChoices: { gap: SPACING.sm, paddingVertical: SPACING.lg, paddingRight: SPACING.lg },
  botChoice: {
    minWidth: 128,
    minHeight: 64,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  botChoiceActive: { borderColor: colors.accent, backgroundColor: colors.accent + '10' },
  botName: { color: colors.textSecondary, fontFamily: FONT_FAMILIES.semibold, fontSize: FONT_SIZES.sm },
  botNameActive: { color: colors.textPrimary },
  botRating: { color: colors.textMuted, fontFamily: FONT_FAMILIES.medium, fontSize: FONT_SIZES.xs, marginTop: 3 },
  botRatingActive: { color: colors.accent },
  practiceActions: { flexDirection: 'row', gap: SPACING.sm },
  tonalButton: {
    flex: 1,
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: colors.accent + '14',
  },
  tonalButtonText: { color: colors.accent, fontFamily: FONT_FAMILIES.bold, fontSize: FONT_SIZES.sm },
  outlineButton: {
    flex: 1,
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  outlineButtonText: { color: colors.textPrimary, fontFamily: FONT_FAMILIES.bold, fontSize: FONT_SIZES.sm },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  friendCopy: { flex: 1, minWidth: 0 },
  friendTitle: { color: colors.textPrimary, fontFamily: FONT_FAMILIES.display, fontSize: FONT_SIZES.lg },
  friendDescription: { color: colors.textMuted, fontFamily: FONT_FAMILIES.body, fontSize: FONT_SIZES.xs, lineHeight: 17, marginTop: 3 },
  roomButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: colors.primary,
  },
  roomButtonText: { color: colors.backgroundDark, fontFamily: FONT_FAMILIES.bold, fontSize: FONT_SIZES.sm },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.72, transform: [{ scale: 0.985 }] },
  bottomSpace: { height: SPACING.xl },
});

export default ModesScreen;
