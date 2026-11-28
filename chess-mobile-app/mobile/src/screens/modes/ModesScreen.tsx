import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, LIGHT_COLORS } from '../../constants/arcane-colors';
import { BORDER_RADIUS, FONT_SIZE, FONT_WEIGHT, SPACING } from '../../constants/arcane-theme';
import { apiService, RankScreenData } from '../../services/api/apiService';
import { useAuthStore } from '../../store/authStore';
import { useArcaneThemeStore } from '../../store/arcaneThemeStore';
import { ThemeToggleButton } from '../../components/common/ThemeToggleButton';

const LOGO = require('../../assets/images/arcane-chess-logo.png');
type Palette = typeof COLORS;
type QueueType = 'RANKED' | 'CASUAL';
type Props = {
  onNavigate?: (id: string, params?: {
    queueType: QueueType;
    timeControlId: string;
    gameModeCode: 'STANDARD';
  }) => void;
};

const TIME_CONTROLS = [
  { id: 'bullet', title: '1 + 0', subtitle: 'Bullet' },
  { id: 'blitz', title: '3 + 2', subtitle: 'Blitz' },
  { id: 'rapid', title: '10 + 0', subtitle: 'Rapid' },
  { id: 'classic', title: '30 + 0', subtitle: 'Cổ điển' },
] as const;

const ModesScreen: React.FC<Props> = ({ onNavigate }) => {
  const isDark = useArcaneThemeStore(state => state.isDark);
  const toggleTheme = useArcaneThemeStore(state => state.toggleTheme);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const [rank, setRank] = useState<RankScreenData | null>(null);
  const [rankLoading, setRankLoading] = useState(false);
  const [rankError, setRankError] = useState<string | null>(null);
  const [timeControlId, setTimeControlId] = useState('blitz');
  const colors: Palette = isDark ? COLORS : LIGHT_COLORS;
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const loadRank = useCallback(async () => {
    if (!isAuthenticated) {
      setRank(null);
      setRankError(null);
      return;
    }
    setRankLoading(true);
    setRankError(null);
    try {
      const response = await apiService.getMyRank();
      if (response.error || !response.data) {
        setRankError(response.error || 'Không tải được xếp hạng.');
        setRank(null);
      } else {
        setRank(response.data);
      }
    } finally {
      setRankLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => { void loadRank(); }, [loadRank]);

  const openMatchmaking = (queueType: QueueType) => {
    onNavigate?.('matchmaking', { queueType, timeControlId, gameModeCode: 'STANDARD' });
  };

  const handleRanked = () => {
    if (rank) openMatchmaking('RANKED');
    else if (isAuthenticated) void loadRank();
    else onNavigate?.('login');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Image source={LOGO} style={styles.logo} accessibilityLabel="Arcane Chess" />
          <View style={styles.headerCopy}>
            <Text style={styles.eyebrow}>ARCANE CHESS</Text>
            <Text style={styles.title}>Chọn cách chơi</Text>
            <Text style={styles.intro}>Một ván nhanh hay một trận cùng bạn bè?</Text>
          </View>
          <ThemeToggleButton />
        </View>

        <View style={styles.rankLine}>
          <View style={styles.rankMark}><Text style={styles.rankMarkText}>R</Text></View>
          <View style={styles.rankCopy}>
            <Text style={styles.rankTitle} numberOfLines={1}>
              {rankLoading ? 'Đang tải xếp hạng…' : rank?.rank.tier.name ?? (isAuthenticated ? 'Chưa xếp hạng' : 'Chế độ khách')}
            </Text>
            <Text style={styles.rankSub} numberOfLines={1}>
              {rank ? rank.season.name : isAuthenticated ? 'Thành tích mùa giải' : 'Đăng nhập để lưu thành tích'}
            </Text>
          </View>
          {rankLoading ? <ActivityIndicator size="small" color={colors.primary} /> : (
            <Text style={styles.rankPoints}>{rank ? rank.rank.rankPoints.toLocaleString('vi-VN') : '—'}</Text>
          )}
        </View>
        {rankError && (
          <Pressable accessibilityRole="button" onPress={() => void loadRank()} style={styles.rankError}>
            <Text style={styles.rankErrorText}>{rankError}  ·  Thử lại</Text>
          </Pressable>
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Đấu trực tuyến</Text>
          <Text style={styles.sectionHint}>Chọn thời lượng ván</Text>
        </View>
        <View style={styles.timeGroup}>
          {TIME_CONTROLS.map((control, index) => {
            const selected = control.id === timeControlId;
            return (
              <Pressable
                key={control.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setTimeControlId(control.id)}
                style={({ pressed }) => [
                  styles.timeOption,
                  index > 0 && styles.timeDivider,
                  selected && styles.timeSelected,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.timeTitle, selected && styles.timeTextSelected]}>{control.title}</Text>
                <Text style={[styles.timeSubtitle, selected && styles.timeTextSelected]}>{control.subtitle}</Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => openMatchmaking('CASUAL')}
          style={({ pressed }) => [styles.findButton, pressed && styles.findButtonPressed]}
        >
          <View style={styles.findButtonCopy}>
            <Text style={styles.findButtonTitle}>Tìm đối thủ</Text>
            <Text style={styles.findButtonSubtitle}>Ghép trận thường · {TIME_CONTROLS.find(item => item.id === timeControlId)?.subtitle}</Text>
          </View>
          <Text style={styles.findArrow}>›</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={handleRanked}
          style={({ pressed }) => [styles.rankedRow, pressed && styles.pressed]}
        >
          <View style={styles.rankedMark}><Text style={styles.rankedMarkText}>♜</Text></View>
          <View style={styles.rankCopy}>
            <Text style={styles.rankedTitle}>Đấu xếp hạng</Text>
            <Text style={styles.rankedSub}>Tích điểm và leo hạng mùa này</Text>
          </View>
          <Text style={styles.rowArrow}>›</Text>
        </Pressable>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Chơi cùng nhau</Text>
          <Text style={styles.sectionHint}>Bạn bè hoặc cùng thiết bị</Text>
        </View>
        <View style={styles.actionGroup}>
          <ActionRow
            styles={styles}
            badgeTone={colors.primary}
            badge="2P"
            title="Hai người, một máy"
            detail="Luân phiên đi quân trên cùng bàn cờ"
            onPress={() => onNavigate?.('local-game')}
          />
          <View style={styles.rowSeparator} />
          <ActionRow
            styles={styles}
            badgeTone={colors.secondary}
            badge="ID"
            title="Phòng bạn bè"
            detail="Tạo phòng hoặc nhập mã để tham gia"
            onPress={() => onNavigate?.('friend-room')}
          />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Luyện tập</Text>
          <Text style={styles.sectionHint}>Chơi một mình</Text>
        </View>
        <View style={styles.actionGroup}>
          <ActionRow
            styles={styles}
            badgeTone={colors.accent}
            badge="♞"
            title="Đấu với máy"
            detail="Tập luyện trước khi vào trận"
            onPress={() => onNavigate?.('bot:3')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

type ActionRowProps = {
  styles: ReturnType<typeof makeStyles>;
  badge: string;
  badgeTone: string;
  title: string;
  detail: string;
  onPress: () => void;
};

const ActionRow: React.FC<ActionRowProps> = ({ styles, badge, badgeTone, title, detail, onPress }) => (
  <Pressable
    accessibilityRole="button"
    onPress={onPress}
    style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
  >
    <View style={[styles.actionBadge, { backgroundColor: `${badgeTone}18`, borderColor: `${badgeTone}44` }]}><Text style={[styles.actionBadgeText, { color: badgeTone }]}>{badge}</Text></View>
    <View style={styles.actionCopy}>
      <Text style={styles.actionTitle}>{title}</Text>
      <Text style={styles.actionDetail}>{detail}</Text>
    </View>
    <Text style={styles.rowArrow}>›</Text>
  </Pressable>
);

const makeStyles = (colors: Palette) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: SPACING.xl, paddingTop: SPACING.xl, paddingBottom: SPACING.xxxl, gap: SPACING.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.md, marginBottom: SPACING.xs },
  logo: { width: 54, height: 54, borderRadius: BORDER_RADIUS.md, borderWidth: 1, borderColor: colors.borderGold },
  headerCopy: { flex: 1 },
  eyebrow: { color: colors.primary, fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.bold, letterSpacing: 1.8 },
  title: { color: colors.textPrimary, fontSize: FONT_SIZE.xxxl, lineHeight: 34, fontWeight: FONT_WEIGHT.bold, marginTop: 5 },
  intro: { color: colors.textSecondary, fontSize: FONT_SIZE.sm, marginTop: 5 },
  themeButton: { minWidth: 62, minHeight: 40, paddingHorizontal: SPACING.md, borderRadius: BORDER_RADIUS.full, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  themeButtonText: { color: colors.textSecondary, fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
  pressed: { opacity: 0.68 },
  rankLine: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.md, backgroundColor: colors.backgroundCard, borderRadius: BORDER_RADIUS.md, borderWidth: 1, borderColor: colors.border },
  rankMark: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' },
  rankMarkText: { color: colors.primary, fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.extrabold },
  rankCopy: { flex: 1 },
  rankTitle: { color: colors.textPrimary, fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold },
  rankSub: { color: colors.textMuted, fontSize: FONT_SIZE.xs, marginTop: 3 },
  rankPoints: { color: colors.primary, fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
  rankError: { paddingHorizontal: SPACING.xs, paddingVertical: SPACING.xs },
  rankErrorText: { color: colors.accentRed, fontSize: FONT_SIZE.xs },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: SPACING.md },
  sectionTitle: { color: colors.textPrimary, fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
  sectionHint: { color: colors.textMuted, fontSize: FONT_SIZE.xs },
  timeGroup: { flexDirection: 'row', padding: 4, backgroundColor: colors.backgroundCard, borderRadius: BORDER_RADIUS.md, borderWidth: 1, borderColor: colors.border },
  timeOption: { flex: 1, minWidth: 0, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: BORDER_RADIUS.sm, paddingHorizontal: 2 },
  timeDivider: { borderLeftWidth: 1, borderLeftColor: colors.border },
  timeSelected: { backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.primary + '88' },
  timeTitle: { color: colors.textSecondary, fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold },
  timeSubtitle: { color: colors.textMuted, fontSize: 9, marginTop: 2 },
  timeTextSelected: { color: colors.primary },
  findButton: { minHeight: 70, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.lg, borderRadius: BORDER_RADIUS.md, backgroundColor: colors.primary },
  findButtonPressed: { backgroundColor: colors.primaryDark },
  findButtonCopy: { flex: 1 },
  findButtonTitle: { color: '#17130D', fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.extrabold },
  findButtonSubtitle: { color: '#40321D', fontSize: FONT_SIZE.xs, marginTop: 3, fontWeight: FONT_WEIGHT.medium },
  findArrow: { color: '#17130D', fontSize: 30, lineHeight: 32, marginLeft: SPACING.md },
  rankedRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  rankedMark: { width: 34, height: 34, borderRadius: BORDER_RADIUS.sm, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  rankedMarkText: { color: colors.primary, fontSize: FONT_SIZE.lg },
  rankedTitle: { color: colors.textPrimary, fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
  rankedSub: { color: colors.textMuted, fontSize: FONT_SIZE.xs, marginTop: 3 },
  actionGroup: { backgroundColor: colors.backgroundCard, borderRadius: BORDER_RADIUS.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  actionRow: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm },
  actionBadge: { width: 42, height: 42, borderRadius: BORDER_RADIUS.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  actionBadgeText: { color: colors.primary, fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.extrabold },
  actionCopy: { flex: 1 },
  actionTitle: { color: colors.textPrimary, fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold },
  actionDetail: { color: colors.textMuted, fontSize: FONT_SIZE.xs, lineHeight: 17, marginTop: 4 },
  rowArrow: { color: colors.textMuted, fontSize: 25, lineHeight: 27, paddingLeft: SPACING.xs },
  rowSeparator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: SPACING.md + 38 + SPACING.md },
});

export default ModesScreen;