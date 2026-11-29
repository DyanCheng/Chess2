// ============================================================
// MatchmakingScreen - Finding PvP opponent
// ============================================================

import React, { useEffect, useMemo } from 'react';
import { ActivityIndicator, Animated, Pressable, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { COLORS as DARK_COLORS, LIGHT_COLORS } from '../../constants/arcane-colors';
import { BORDER_RADIUS, FONT_SIZE, FONT_WEIGHT, SPACING } from '../../constants/arcane-theme';
import { RootStackParamList } from '../../navigation/types';
import { useMatchmaking } from '../../hooks/useMatchmaking';
import { useArcaneThemeStore } from '../../store/arcaneThemeStore';
import { formatTime } from '../../utils/formatCurrency';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type MatchmakingRoute = RouteProp<RootStackParamList, 'Matchmaking'>;
type Palette = typeof DARK_COLORS;

const TIME_LABELS: Record<string, string> = {
  bullet: 'Bullet · 1 phút',
  blitz: 'Blitz · 3 + 2',
  blitz3: 'Blitz · 3 phút',
  rapid: 'Rapid · 10 phút',
  classic: 'Cổ điển · 30 phút',
};

export const MatchmakingScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<MatchmakingRoute>();
  const isDark = useArcaneThemeStore(state => state.isDark);
  const colors: Palette = isDark ? DARK_COLORS : LIGHT_COLORS;
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { width, height } = useWindowDimensions();
  const options = route.params ?? { queueType: 'CASUAL' as const, timeControlId: 'blitz', gameModeCode: 'STANDARD' };
  const { matchStatus, searchTime, startSearching, cancelSearch, match, candidate, readyForCandidate, changeOpponent, error } = useMatchmaking(options);
  const matchFound = !!match;
  const candidateFound = !!candidate;
  const timeControlLabel = TIME_LABELS[options.timeControlId] ?? options.timeControlId.toUpperCase();
  const radarSize = Math.min(208, Math.max(124, Math.min(width * 0.54, height * (candidate ? 0.20 : 0.28))));
  const pulseAnim = React.useRef(new Animated.Value(1)).current;
  const rotateAnim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    startSearching();
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.07, duration: 1200, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1, duration: 1200, useNativeDriver: true }),
    ]));
    const rotate = Animated.loop(Animated.timing(rotateAnim, { toValue: 1, duration: 4200, useNativeDriver: true }));
    pulse.start();
    rotate.start();
    return () => {
      pulse.stop();
      rotate.stop();
      cancelSearch();
    };
  }, [startSearching, cancelSearch, pulseAnim, rotateAnim]);

  useEffect(() => {
    if (!match) return;
    const timeout = setTimeout(() => navigation.replace('GamePvP', match), 500);
    return () => clearTimeout(timeout);
  }, [match, navigation]);

  const spin = rotateAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const title = matchFound ? 'Đã tìm thấy đối thủ' : candidateFound ? 'Đối thủ đã sẵn sàng?' : error ? 'Chưa thể tìm trận' : 'Đang tìm đối thủ';
  const statusText = error ? 'Mất kết nối máy chủ' : matchFound ? 'Đang vào bàn cờ' : candidateFound ? 'Đã ghép cặp' : 'Đang kết nối';
  const queueLabel = options.queueType === 'RANKED' ? 'XẾP HẠNG' : 'ĐẤU THƯỜNG';

  const leaveSearch = () => {
    cancelSearch();
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Đóng tìm trận" onPress={leaveSearch} style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}>
            <Text style={styles.closeText}>×</Text>
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={styles.headerEyebrow}>GHÉP TRẬN</Text>
            <Text style={styles.headerTitle}>Tìm đối thủ</Text>
          </View>
          <View style={styles.queuePill}><Text style={styles.queuePillText}>{queueLabel}</Text></View>
        </View>

        <View style={styles.content}>
          <View style={[styles.statusPill, error && styles.statusPillError]}>
            {error ? <View style={[styles.statusDot, { backgroundColor: colors.accentRed }]} /> : matchFound ? <Text style={styles.statusCheck}>✓</Text> : <ActivityIndicator size="small" color={colors.accentGreen} />}
            <Text style={[styles.statusText, error && { color: colors.accentRed }]}>{statusText}</Text>
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.modeDetails}>{queueLabel}  ·  {timeControlLabel}</Text>

          {candidate && (
            <View style={styles.candidatePanel}>
              <View style={styles.candidateHeading}>
                <View style={styles.candidateGlyph}><Text style={styles.candidateGlyphText}>♞</Text></View>
                <View style={styles.candidateCopy}>
                  <Text style={styles.candidateTitle}>Đã ghép được một đối thủ</Text>
                  <Text style={styles.candidateText}>
                    {candidate.ready
                      ? `Bạn đã sẵn sàng · đang chờ đối thủ (${candidate.readyCount}/2)`
                      : candidate.readyCount > 0
                        ? 'Đối thủ đã sẵn sàng. Xác nhận để bắt đầu ván đấu.'
                        : 'Cả hai cùng xác nhận để bắt đầu ván đấu.'}
                  </Text>
                </View>
              </View>
              <View style={styles.candidateFooter}>
                <View style={styles.waitDot} />
                <Text style={styles.candidateTimeout}>Xác nhận trong {candidate.timeoutSeconds} giây</Text>
              </View>
            </View>
          )}

          <Animated.View style={[styles.radarContainer, { width: radarSize, height: radarSize, transform: [{ scale: pulseAnim }] }]}>
            <View style={[styles.radarRingOuter, { width: radarSize, height: radarSize, borderRadius: radarSize / 2 }]} />
            <View style={[styles.radarRingInner, { width: radarSize * 0.68, height: radarSize * 0.68, borderRadius: radarSize * 0.34 }]} />
            <Animated.View style={[styles.radarSweep, { width: radarSize, height: radarSize, borderRadius: radarSize / 2, borderTopWidth: radarSize / 2, borderRightWidth: radarSize / 2, transform: [{ rotate: spin }] }]} />
            <View style={styles.radarCore}><Text style={styles.radarIcon}>♞</Text></View>
          </Animated.View>

          <View style={styles.statsContainer}>
            <Text style={styles.timeLabel}>THỜI GIAN TÌM</Text>
            <Text style={styles.timeText}>{formatTime(searchTime)}</Text>
            {!matchFound && !candidate && (
              <Text style={styles.estimatedText}>Thời gian chờ dự kiến · {formatTime(matchStatus.estimatedWait)}</Text>
            )}
            <View style={styles.connectionLine}>
              <View style={[styles.connectionDot, { backgroundColor: error ? colors.accentRed : colors.accentGreen }]} />
              <Text style={styles.playersOnline}>{error ? 'Máy chủ chưa kết nối' : 'Đang tìm trong hàng chờ'}</Text>
            </View>
          </View>
        </View>

        {!matchFound && (
          <View style={styles.actionContainer}>
            {candidate ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: candidate.ready }}
                  disabled={candidate.ready}
                  onPress={readyForCandidate}
                  style={({ pressed }) => [styles.primaryButton, candidate.ready && styles.disabledButton, pressed && !candidate.ready && styles.primaryPressed]}
                >
                  <Text style={styles.primaryButtonText}>{candidate.ready ? 'ĐÃ SẴN SÀNG' : 'SẴN SÀNG'}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={changeOpponent} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
                  <Text style={styles.secondaryButtonText}>Đổi đối thủ</Text>
                </Pressable>
              </>
            ) : error ? (
              <Pressable accessibilityRole="button" onPress={startSearching} style={({ pressed }) => [styles.primaryButton, pressed && styles.primaryPressed]}>
                <Text style={styles.primaryButtonText}>Thử kết nối lại</Text>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" onPress={leaveSearch} style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}>
              <Text style={styles.cancelButtonText}>Hủy tìm trận</Text>
            </Pressable>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
};

const makeStyles = (colors: Palette) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: SPACING.xl, paddingTop: SPACING.sm, paddingBottom: SPACING.md, justifyContent: 'space-between' },
  header: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  closeButton: { width: 40, height: 40, borderRadius: BORDER_RADIUS.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.backgroundCard, borderWidth: 1, borderColor: colors.border },
  closeText: { color: colors.textSecondary, fontSize: 25, lineHeight: 27 },
  headerCopy: { flex: 1 },
  headerEyebrow: { color: colors.primary, fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.bold, letterSpacing: 1.4 },
  headerTitle: { color: colors.textPrimary, fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.bold, marginTop: 3 },
  queuePill: { paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderRadius: BORDER_RADIUS.full, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  queuePillText: { color: colors.textSecondary, fontSize: 9, fontWeight: FONT_WEIGHT.bold, letterSpacing: 0.8 },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: SPACING.md },
  statusPill: { minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingHorizontal: SPACING.md, borderRadius: BORDER_RADIUS.full, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  statusPillError: { borderColor: colors.accentRed + '66' },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusCheck: { color: colors.accentGreen, fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.extrabold },
  statusText: { color: colors.textSecondary, fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold },
  title: { color: colors.textPrimary, fontSize: FONT_SIZE.xxl, lineHeight: 29, fontWeight: FONT_WEIGHT.bold, textAlign: 'center', marginTop: SPACING.md },
  modeDetails: { color: colors.textMuted, fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold, letterSpacing: 0.8, textAlign: 'center', marginTop: SPACING.xs },
  candidatePanel: { width: '100%', maxWidth: 420, padding: SPACING.md, marginTop: SPACING.md, backgroundColor: colors.backgroundCard, borderRadius: BORDER_RADIUS.md, borderWidth: 1, borderColor: colors.primary + '66' },
  candidateHeading: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  candidateGlyph: { width: 38, height: 38, borderRadius: BORDER_RADIUS.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary + '18' },
  candidateGlyphText: { color: colors.primary, fontSize: FONT_SIZE.xl },
  candidateCopy: { flex: 1, gap: 3 },
  candidateTitle: { color: colors.textPrimary, fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold },
  candidateText: { color: colors.textSecondary, fontSize: FONT_SIZE.xs, lineHeight: 17 },
  candidateFooter: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, marginTop: SPACING.sm, paddingTop: SPACING.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  waitDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  candidateTimeout: { color: colors.textMuted, fontSize: FONT_SIZE.xs },
  radarContainer: { alignItems: 'center', justifyContent: 'center', marginVertical: SPACING.md },
  radarRingOuter: { position: 'absolute', borderWidth: 1, borderColor: colors.primary + (colors.background === DARK_COLORS.background ? '42' : '55') },
  radarRingInner: { position: 'absolute', borderWidth: 1, borderColor: colors.secondary + '55', backgroundColor: colors.secondary + '08' },
  radarSweep: { position: 'absolute', borderTopColor: colors.primary + '38', borderRightColor: 'transparent', opacity: 0.72 },
  radarCore: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.backgroundCard, borderWidth: 1, borderColor: colors.primary + '77' },
  radarIcon: { color: colors.primary, fontSize: 31 },
  statsContainer: { alignItems: 'center', gap: 3 },
  timeLabel: { color: colors.textMuted, fontSize: 9, fontWeight: FONT_WEIGHT.bold, letterSpacing: 1.5 },
  timeText: { color: colors.textPrimary, fontSize: FONT_SIZE.xxxl, lineHeight: 35, fontWeight: FONT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  estimatedText: { color: colors.textMuted, fontSize: FONT_SIZE.xs, marginTop: 2 },
  connectionLine: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, marginTop: SPACING.sm },
  connectionDot: { width: 6, height: 6, borderRadius: 3 },
  playersOnline: { color: colors.textSecondary, fontSize: FONT_SIZE.xs },
  actionContainer: { width: '100%', gap: SPACING.sm, paddingBottom: SPACING.sm },
  primaryButton: { minHeight: 54, alignItems: 'center', justifyContent: 'center', borderRadius: BORDER_RADIUS.md, backgroundColor: colors.primary },
  primaryPressed: { backgroundColor: colors.primaryDark },
  primaryButtonText: { color: '#17130D', fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.extrabold, letterSpacing: 0.6 },
  secondaryButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: BORDER_RADIUS.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  secondaryButtonText: { color: colors.textPrimary, fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
  cancelButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: BORDER_RADIUS.md },
  cancelButtonText: { color: colors.textMuted, fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.medium },
  disabledButton: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
});