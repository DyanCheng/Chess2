import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChessBoard } from '../../components/chess/ChessBoard';
import { COLORS as DARK_COLORS, LIGHT_COLORS } from '../../constants/arcane-colors';
import { RootStackParamList } from '../../navigation/types';
import { apiService, RankedGameAnalysis, RankedMistake } from '../../services/api/apiService';
import {
  getDailyPuzzleBoard,
  getDailyPuzzleLegalMoves,
  playDailyPuzzleMove,
} from '../../services/game/dailyPuzzle';
import { BoardPosition } from '../../types/chess';
import { useArcaneThemeStore } from '../../store/arcaneThemeStore';

type Palette = typeof DARK_COLORS;
type Navigation = NativeStackNavigationProp<RootStackParamList>;

const classificationLabel: Record<RankedMistake['classification'], string> = {
  BLUNDER: 'BLUNDER',
  MISTAKE: 'MISTAKE',
  INACCURACY: 'INACCURACY',
};

const classificationColor: Record<RankedMistake['classification'], string> = {
  BLUNDER: '#EF5350',
  MISTAKE: '#FF9F43',
  INACCURACY: '#F6C453',
};

const squareToPosition = (square: string): BoardPosition => ({
  row: 8 - Number(square[1]),
  col: square.charCodeAt(0) - 97,
});

const formatDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Ngày không xác định'
    : date.toLocaleDateString('vi-VN');
};

export const MistakeAnalysisScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const isDark = useArcaneThemeStore(state => state.isDark);
  const colors: Palette = isDark ? DARK_COLORS : LIGHT_COLORS;
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [analysis, setAnalysis] = useState<RankedGameAnalysis[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMistake, setSelectedMistake] = useState<RankedMistake | null>(null);
  const [replayFen, setReplayFen] = useState<string | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<BoardPosition | null>(null);
  const [lastMove, setLastMove] = useState<{ from: BoardPosition; to: BoardPosition } | null>(null);
  const [boardWidth, setBoardWidth] = useState(0);
  const [replayFeedback, setReplayFeedback] = useState('Chọn một quân để tự thử lại vị trí.');

  const loadAnalysis = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiService.getRankedMistakes();
      if (!response.data || !Array.isArray(response.data.matches)) {
        setError(response.error || 'Máy chủ trả về dữ liệu phân tích không hợp lệ.');
        return;
      }
      setAnalysis(response.data.matches);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không thể tải phân tích.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalysis();
  }, [loadAnalysis]);

  const replayBoard = useMemo(
    () => replayFen ? getDailyPuzzleBoard(replayFen) : null,
    [replayFen],
  );
  const validMoves = useMemo(
    () => replayFen && selectedSquare
      ? getDailyPuzzleLegalMoves(replayFen, selectedSquare)
      : [],
    [replayFen, selectedSquare],
  );

  const selectMistake = (mistake: RankedMistake) => {
    setSelectedMistake(mistake);
    setReplayFen(mistake.fenBefore);
    setSelectedSquare(null);
    setLastMove(null);
    setReplayFeedback('Chọn một quân để tự thử lại vị trí.');
  };

  const resetReplay = () => {
    if (!selectedMistake) return;
    setReplayFen(selectedMistake.fenBefore);
    setSelectedSquare(null);
    setLastMove(null);
    setReplayFeedback('Vị trí đã được đặt lại. Hãy thử một nước đi khác.');
  };

  const handleReplaySquare = (position: BoardPosition) => {
    if (!replayFen || !replayBoard) return;
    const isDestination = validMoves.some(move =>
      move.row === position.row && move.col === position.col,
    );
    if (selectedSquare && isDestination) {
      const result = playDailyPuzzleMove(replayFen, selectedSquare, position);
      setSelectedSquare(null);
      if (!result) {
        setReplayFeedback('Không thể phát lại nước đi này. Hãy đặt lại vị trí.');
        return;
      }
      setReplayFen(result.fen);
      setLastMove({ from: selectedSquare, to: position });
      setReplayFeedback('Nước đi hợp lệ. Phân tích thử lại không làm thay đổi kết quả trận hay Rank.');
      return;
    }

    const sideToMove = replayFen.split(' ')[1] === 'b' ? 'black' : 'white';
    if (replayBoard[position.row]?.[position.col]?.color === sideToMove) {
      setSelectedSquare(position);
      setReplayFeedback('Chọn ô được đánh dấu để đi quân.');
    } else {
      setReplayFeedback('Hãy chọn một quân đang tới lượt.');
    }
  };

  const closeReplay = () => {
    setSelectedMistake(null);
    setReplayFen(null);
    setSelectedSquare(null);
    setLastMove(null);
  };

  const openRankedMatchmaking = () => navigation.navigate('Matchmaking', {
    queueType: 'RANKED',
    timeControlId: 'blitz3',
    gameModeCode: 'STANDARD',
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Text style={styles.backText}>‹</Text>
          </TouchableOpacity>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>PHÂN TÍCH SAI LẦM</Text>
            <Text style={styles.subtitle}>Tối đa 10 ván Rank đã hoàn thành</Text>
          </View>
        </View>

        <View style={styles.engineNote}>
          <Text style={styles.engineTitle}>ENGINE ARCANE · ĐỘ SÂU 2</Text>
          <Text style={styles.engineText}>
            Chỉ đọc lịch sử. Phân tích không thay đổi kết quả ván hoặc điểm Rank.
          </Text>
        </View>

        {loading && !analysis ? (
          <View style={[styles.stateCard, styles.centered]}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.bodyText}>Đang tải và phân tích các ván Rank...</Text>
          </View>
        ) : error && !analysis ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Không thể tải phân tích</Text>
            <Text style={styles.bodyText}>{error}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => void loadAnalysis()} style={styles.actionButton}>
              <Text style={styles.actionText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {error ? (
              <View style={styles.inlineError}>
                <Text style={styles.bodyText}>{error}</Text>
                <TouchableOpacity accessibilityRole="button" onPress={() => void loadAnalysis()}>
                  <Text style={styles.retryText}>Tải lại</Text>
                </TouchableOpacity>
              </View>
            ) : null}
            {loading ? <ActivityIndicator color={colors.primary} /> : null}
            {!analysis?.length ? (
              <View style={styles.stateCard}>
                <Text style={styles.stateTitle}>Chưa có ván Rank đã hoàn thành</Text>
                <Text style={styles.bodyText}>
                  Sau khi hoàn tất trận Rank, các nước đi cần cải thiện sẽ xuất hiện ở đây.
                </Text>
                <TouchableOpacity accessibilityRole="button" onPress={openRankedMatchmaking} style={styles.actionButton}>
                  <Text style={styles.actionText}>Tìm trận Rank 3+0</Text>
                </TouchableOpacity>
              </View>
            ) : analysis.map(match => (
              <View key={match.id} style={styles.matchCard}>
                <View style={styles.matchHeading}>
                  <Text style={styles.matchDate}>{formatDate(match.playedAt)}</Text>
                  <Text style={styles.matchResult}>
                    {match.result === 'win' ? 'THẮNG' : match.result === 'loss' ? 'THUA' : 'HÒA'}
                  </Text>
                </View>
                {match.analysisError ? (
                  <Text style={styles.analysisWarning}>{match.analysisError}</Text>
                ) : match.mistakes.length ? (
                  match.mistakes.map(mistake => (
                    <TouchableOpacity
                      key={`${match.id}-${mistake.moveNumber}`}
                      accessibilityRole="button"
                      onPress={() => selectMistake(mistake)}
                      style={styles.mistakeRow}
                    >
                      <View style={[
                        styles.severityBadge,
                        { borderColor: classificationColor[mistake.classification] },
                      ]}>
                        <Text style={[
                          styles.severityText,
                          { color: classificationColor[mistake.classification] },
                        ]}>
                          {classificationLabel[mistake.classification]}
                        </Text>
                      </View>
                      <View style={styles.mistakeCopy}>
                        <Text style={styles.mistakeTitle}>
                          Nước {mistake.moveNumber}: {mistake.playedMove} → {mistake.bestMove}
                        </Text>
                        <Text style={styles.mistakeSub}>
                          Mất {(mistake.centipawnLoss / 100).toFixed(1)} tốt · Nhấn để thử lại
                        </Text>
                      </View>
                      <Text style={styles.disclosure}>›</Text>
                    </TouchableOpacity>
                  ))
                ) : (
                  <Text style={styles.bodyText}>Không phát hiện sai lầm từ 0,5 tốt trong ván này.</Text>
                )}
              </View>
            ))}
          </>
        )}

        {selectedMistake && replayFen && replayBoard ? (
          <View style={styles.replayCard}>
            <View style={styles.replayHeading}>
              <Text style={styles.stateTitle}>Thử lại nước {selectedMistake.moveNumber}</Text>
              <TouchableOpacity accessibilityRole="button" onPress={closeReplay}>
                <Text style={styles.retryText}>Đóng</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.bodyText}>
              Bạn đã đi {selectedMistake.playedMove}; engine đề xuất {selectedMistake.bestMove}.
            </Text>
            <Text style={styles.explanation}>{selectedMistake.explanation}</Text>
            <View style={styles.boardArea} onLayout={event => setBoardWidth(event.nativeEvent.layout.width)}>
              {boardWidth > 0 ? (
                <ChessBoard
                  board={replayBoard}
                  selectedSquare={selectedSquare}
                  validMoves={validMoves}
                  lastMove={lastMove}
                  onSquarePress={handleReplaySquare}
                  isInteractive
                  maxBoardWidth={boardWidth}
                />
              ) : null}
            </View>
            <Text style={styles.replayFeedback}>{replayFeedback}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={resetReplay} style={styles.actionButton}>
              <Text style={styles.actionText}>Đặt lại vị trí</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (colors: Palette) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12, paddingBottom: 28 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.backgroundCard,
    borderWidth: 1,
    borderColor: colors.border,
  },
  backText: { color: colors.primary, fontSize: 28, lineHeight: 30 },
  headerCopy: { flex: 1, gap: 3 },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '900' },
  subtitle: { color: colors.textMuted, fontSize: 11 },
  engineNote: {
    borderRadius: 12,
    padding: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 5,
  },
  engineTitle: { color: colors.primary, fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  engineText: { color: colors.textSecondary, fontSize: 11, lineHeight: 16 },
  stateCard: {
    borderRadius: 14,
    padding: 14,
    backgroundColor: colors.backgroundCard,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  centered: { alignItems: 'center', justifyContent: 'center', minHeight: 120 },
  stateTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
  bodyText: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 },
  actionButton: {
    alignSelf: 'flex-start',
    borderRadius: 9,
    paddingHorizontal: 13,
    paddingVertical: 9,
    backgroundColor: colors.primary,
  },
  actionText: { color: colors.backgroundDark, fontSize: 11, fontWeight: '900' },
  inlineError: {
    borderRadius: 10,
    padding: 10,
    backgroundColor: colors.backgroundCard,
    borderWidth: 1,
    borderColor: '#EF5350',
    gap: 6,
  },
  retryText: { color: colors.primary, fontSize: 11, fontWeight: '800' },
  matchCard: {
    borderRadius: 14,
    padding: 12,
    backgroundColor: colors.backgroundCard,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 9,
  },
  matchHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  matchDate: { color: colors.textPrimary, fontSize: 12, fontWeight: '800' },
  matchResult: { color: colors.textMuted, fontSize: 9, fontWeight: '900' },
  analysisWarning: { color: '#EF5350', fontSize: 11, lineHeight: 17 },
  mistakeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  severityBadge: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  severityText: { fontSize: 8, fontWeight: '900' },
  mistakeCopy: { flex: 1, gap: 3 },
  mistakeTitle: { color: colors.textPrimary, fontSize: 11, fontWeight: '800' },
  mistakeSub: { color: colors.textMuted, fontSize: 10 },
  disclosure: { color: colors.primary, fontSize: 20 },
  replayCard: {
    borderRadius: 14,
    padding: 12,
    backgroundColor: colors.backgroundCard,
    borderWidth: 1,
    borderColor: colors.primary,
    gap: 10,
  },
  replayHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  explanation: { color: colors.accent, fontSize: 11, lineHeight: 17 },
  boardArea: { width: '100%', alignItems: 'center' },
  replayFeedback: { color: colors.textSecondary, fontSize: 11, lineHeight: 16 },
});
