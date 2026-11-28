import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Chess } from 'chess.js';
import { ChessBoard } from '../../components/chess/ChessBoard';
import { COLORS as DARK_COLORS, LIGHT_COLORS } from '../../constants/arcane-colors';
import { BORDER_RADIUS, FONT_SIZE, FONT_WEIGHT, SHADOW, SPACING } from '../../constants/arcane-theme';
import { RootStackParamList } from '../../navigation/types';
import {
  apiService,
  EndgameLessonDefinition,
  EndgameProgressResponse,
} from '../../services/api/apiService';
import {
  getDailyPuzzleBoard,
  getDailyPuzzleLegalMoves,
  playDailyPuzzleMove,
} from '../../services/game/dailyPuzzle';
import { BoardPosition } from '../../types/chess';
import { useArcaneThemeStore } from '../../store/arcaneThemeStore';
import { useAuthStore } from '../../store/authStore';

type Palette = typeof DARK_COLORS;
type Navigation = NativeStackNavigationProp<RootStackParamList>;

const squareToPosition = (square: string): BoardPosition => ({
  row: 8 - Number(square[1]),
  col: square.charCodeAt(0) - 97,
});

export const EndgameScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const insets = useSafeAreaInsets();
  const isDark = useArcaneThemeStore(state => state.isDark);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const isGuest = useAuthStore(state => state.isGuest);
  const exitGuestMode = useAuthStore(state => state.exitGuestMode);
  const colors: Palette = isDark ? DARK_COLORS : LIGHT_COLORS;
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [catalog, setCatalog] = useState<EndgameLessonDefinition[] | null>(null);
  const [progress, setProgress] = useState<EndgameProgressResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeLesson, setActiveLesson] = useState<EndgameLessonDefinition | null>(null);
  const [fen, setFen] = useState<string | null>(null);
  const [movesUci, setMovesUci] = useState<string[]>([]);
  const [selectedSquare, setSelectedSquare] = useState<BoardPosition | null>(null);
  const [lastMove, setLastMove] = useState<{ from: BoardPosition; to: BoardPosition } | null>(null);
  const [boardWidth, setBoardWidth] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [isHintVisible, setIsHintVisible] = useState(false);
  const [isEngineThinking, setIsEngineThinking] = useState(false);
  const [engineRetry, setEngineRetry] = useState<{
    fen: string;
    movesUci: string[];
    completeAfterReply: boolean;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [pendingCompletion, setPendingCompletion] = useState<string[] | null>(null);
  const [isLessonComplete, setIsLessonComplete] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const loadData = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [catalogResponse, progressResponse] = await Promise.all([
        apiService.getEndgameCatalog(),
        apiService.getEndgameProgress(),
      ]);
      if (!catalogResponse.data || !Array.isArray(catalogResponse.data.lessons)) {
        setError(catalogResponse.error || 'Không thể tải giáo trình tàn cuộc.');
        return;
      }
      if (!progressResponse.data || !Array.isArray(progressResponse.data.completedLessonIds)) {
        setError(progressResponse.error || 'Không thể tải tiến độ tàn cuộc.');
        return;
      }
      setCatalog(catalogResponse.data.lessons);
      setProgress(progressResponse.data);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không thể tải giáo trình tàn cuộc.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void loadData();
  }, [loadData, retryCount]);

  const saveCompletion = async (
    lesson: EndgameLessonDefinition,
    history: string[],
  ) => {
    setPendingCompletion(history);
    setIsSaving(true);
    setError(null);
    const response = await apiService.completeEndgameLesson(lesson.id, history);
    setIsSaving(false);
    if (!response.data) {
      setError(response.error || 'Không thể lưu tiến độ. Hãy thử lại.');
      return;
    }
    setProgress(response.data);
    setPendingCompletion(null);
    setIsLessonComplete(true);
    setFeedback('Mục tiêu hoàn thành! Tiến độ đã được lưu vào tài khoản.');
  };

  const playEngineMove = async (
    lesson: EndgameLessonDefinition,
    position: string,
    history: string[],
    completeAfterReply: boolean,
  ) => {
    setIsEngineThinking(true);
    setError(null);
    const response = await apiService.getEndgameEngineMove(lesson.id, position);
    if (!response.data) {
      setEngineRetry({ fen: position, movesUci: history, completeAfterReply });
      setError(response.error || 'Arcane chưa thể trả lời. Hãy thử lại.');
      setIsEngineThinking(false);
      return;
    }

    const [from, to] = [response.data.moveUci.slice(0, 2), response.data.moveUci.slice(2, 4)];
    const localMove = playDailyPuzzleMove(position, squareToPosition(from), squareToPosition(to));
    if (!localMove || localMove.uci !== response.data.moveUci || localMove.fen !== response.data.fen) {
      setEngineRetry({ fen: position, movesUci: history, completeAfterReply });
      setError('Nước đi Arcane trả về không khớp với thế cờ hiện tại.');
      setIsEngineThinking(false);
      return;
    }

    const nextHistory = [...history, response.data.moveUci];
    setFen(response.data.fen);
    setMovesUci(nextHistory);
    setLastMove({ from: squareToPosition(from), to: squareToPosition(to) });
    setSelectedSquare(null);
    setEngineRetry(null);
    setIsEngineThinking(false);

    if (completeAfterReply) {
      await saveCompletion(lesson, nextHistory);
    } else if (response.data.isCheckmate || response.data.isDraw) {
      setFeedback('Ván đã kết thúc trước khi đạt mục tiêu. Hãy thử lại thế cờ.');
    } else {
      setFeedback('Arcane đã đi. Đến lượt bạn.');
    }
  };

  const startLesson = (lesson: EndgameLessonDefinition) => {
    setActiveLesson(lesson);
    setFen(lesson.fen);
    setMovesUci([]);
    setSelectedSquare(null);
    setLastMove(null);
    setIsHintVisible(false);
    setIsLessonComplete(false);
    setEngineRetry(null);
    setPendingCompletion(null);
    setError(null);
    setFeedback(lesson.playerColor === 'w' ? 'Đến lượt bạn.' : 'Arcane đang đi trước.');
    if (new Chess(lesson.fen).turn() !== lesson.playerColor) {
      void playEngineMove(lesson, lesson.fen, [], false);
    }
  };

  const resetLesson = () => {
    if (!activeLesson || isEngineThinking || isSaving) return;
    startLesson(activeLesson);
  };

  const handleSquarePress = (position: BoardPosition) => {
    if (!activeLesson || !fen || isEngineThinking || isSaving || isLessonComplete) return;
    const currentBoard = getDailyPuzzleBoard(fen);
    const legalMoves = selectedSquare ? getDailyPuzzleLegalMoves(fen, selectedSquare) : [];
    const isDestination = legalMoves.some(
      move => move.row === position.row && move.col === position.col,
    );

    if (selectedSquare && isDestination) {
      const move = playDailyPuzzleMove(fen, selectedSquare, position);
      setSelectedSquare(null);
      if (!move) {
        setFeedback('Nước đi không hợp lệ. Hãy thử ô được đánh dấu.');
        return;
      }

      const afterMove = new Chess(move.fen);
      const reachedObjective = activeLesson.goal === 'promotion'
        ? move.uci.length === 5
        : move.uci === activeLesson.targetMove && afterMove.isCheck();
      const nextHistory = [...movesUci, move.uci];
      setFen(move.fen);
      setMovesUci(nextHistory);
      setLastMove({ from: selectedSquare, to: position });

      if (afterMove.isGameOver()) {
        if (reachedObjective) void saveCompletion(activeLesson, nextHistory);
        else setFeedback('Ván đã kết thúc trước khi đạt mục tiêu. Hãy thử lại thế cờ.');
        return;
      }
      void playEngineMove(activeLesson, move.fen, nextHistory, reachedObjective);
      return;
    }

    const piece = currentBoard[position.row]?.[position.col];
    const playerColor = activeLesson.playerColor === 'w' ? 'white' : 'black';
    if (piece?.color === playerColor) {
      setSelectedSquare(position);
      setFeedback('Chọn ô được đánh dấu để đi quân.');
    } else {
      setFeedback('Hãy chọn quân của bạn đang tới lượt.');
    }
  };

  const retryPendingAction = () => {
    if (!activeLesson) return;
    if (pendingCompletion) {
      void saveCompletion(activeLesson, pendingCompletion);
    } else if (engineRetry) {
      void playEngineMove(
        activeLesson,
        engineRetry.fen,
        engineRetry.movesUci,
        engineRetry.completeAfterReply,
      );
    } else {
      setRetryCount(count => count + 1);
    }
  };

  const nextLesson = () => {
    if (!activeLesson || !catalog) return;
    const next = catalog.find(lesson => lesson.chapter === activeLesson.chapter + 1);
    if (next) startLesson(next);
    else setActiveLesson(null);
  };

  const activeBoard = fen ? getDailyPuzzleBoard(fen) : null;
  const validMoves = fen && selectedSquare
    ? getDailyPuzzleLegalMoves(fen, selectedSquare)
    : [];
  const activeTurn = fen?.split(' ')[1] === 'b' ? 'b' : 'w';

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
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
            <Text style={styles.title}>TÀN CUỘC KINH ĐIỂN</Text>
            <Text style={styles.subtitle}>Luyện thế cờ với AI Arcane</Text>
          </View>
        </View>

        {!isAuthenticated ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Đăng nhập để lưu tiến độ</Text>
            <Text style={styles.bodyText}>Giáo trình và bài đã mở khóa được đồng bộ theo tài khoản.</Text>
            {isGuest && (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={exitGuestMode}
                style={styles.actionButton}
              >
                <Text style={styles.actionText}>Đăng nhập</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : loading && !catalog ? (
          <View style={[styles.stateCard, styles.centered]}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.bodyText}>Đang tải giáo trình và tiến độ...</Text>
          </View>
        ) : error && !catalog ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Không thể tải giáo trình</Text>
            <Text style={styles.bodyText}>{error}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => setRetryCount(n => n + 1)} style={styles.actionButton}>
              <Text style={styles.actionText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : catalog && progress ? (
          <>
            <View style={styles.introCard}>
              <Text style={styles.introTitle}>Ba thế cờ kinh điển</Text>
              <Text style={styles.bodyText}>
                Vua - Tốt, kỹ thuật cầu Xe Lucena và thế phòng thủ Philidor. Arcane sẽ phản hồi bằng nước đi hợp lệ.
              </Text>
              <Text style={styles.progressText}>
                {progress.completedLessonIds.length}/{catalog.length} bài đã hoàn thành
              </Text>
            </View>
            {error ? (
              <View style={styles.inlineError}>
                <Text style={styles.errorText}>{error}</Text>
                <TouchableOpacity accessibilityRole="button" onPress={() => setRetryCount(n => n + 1)}>
                  <Text style={styles.retryText}>Thử lại</Text>
                </TouchableOpacity>
              </View>
            ) : null}
            {catalog.map(lesson => {
              const isComplete = progress.completedLessonIds.includes(lesson.id);
              const isUnlocked = isComplete || progress.unlockedLessonId === lesson.id;
              return (
                <TouchableOpacity
                  key={lesson.id}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !isUnlocked }}
                  disabled={!isUnlocked}
                  onPress={() => startLesson(lesson)}
                  style={[styles.lessonCard, !isUnlocked && styles.lessonCardLocked]}
                >
                  <View style={styles.lessonHeading}>
                    <Text style={styles.lessonChapter}>BÀI {lesson.chapter}</Text>
                    <Text style={[styles.lessonStatus, isComplete && styles.lessonStatusComplete]}>
                      {isComplete ? 'Đã hoàn thành' : isUnlocked ? 'Đang mở' : 'Đã khóa'}
                    </Text>
                  </View>
                  <Text style={styles.lessonTitle}>{lesson.title}</Text>
                  <Text style={styles.lessonDescription}>{lesson.description}</Text>
                  <Text style={styles.lessonObjective}>Mục tiêu: {lesson.objective}</Text>
                </TouchableOpacity>
              );
            })}
          </>
        ) : (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Chưa có bài tàn cuộc</Text>
            <Text style={styles.bodyText}>Giáo trình hiện chưa trả về bài học nào.</Text>
          </View>
        )}
      </ScrollView>

      {activeLesson && fen && (
        <Modal
          visible
          animationType="slide"
          presentationStyle="fullScreen"
          onRequestClose={() => setActiveLesson(null)}
        >
          <View
            style={[
              styles.gameScreen,
              { paddingTop: insets.top + SPACING.md, paddingBottom: insets.bottom + SPACING.md },
            ]}
          >
            <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
            <View style={styles.gameHeader}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Đóng bài tàn cuộc"
                onPress={() => setActiveLesson(null)}
                style={styles.gameIconButton}
              >
                <Text style={styles.gameIcon}>‹</Text>
              </Pressable>
              <View style={styles.gameHeaderCopy}>
                <Text style={styles.gameTitle}>{activeLesson.title}</Text>
                <Text style={styles.gameSubtitle}>{activeLesson.theme.toUpperCase()}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Chơi lại từ đầu"
                disabled={isEngineThinking || isSaving}
                onPress={resetLesson}
                style={[styles.gameIconButton, (isEngineThinking || isSaving) && styles.disabled]}
              >
                <Text style={styles.gameIcon}>↻</Text>
              </Pressable>
            </View>

            <View style={styles.objectiveCard}>
              <Text style={styles.objectiveLabel}>NHIỆM VỤ</Text>
              <Text style={styles.objectiveText}>{activeLesson.objective}</Text>
              {isHintVisible && <Text style={styles.hintText}>Gợi ý: {activeLesson.hint}</Text>}
            </View>

            <View style={styles.boardArea} onLayout={event => setBoardWidth(event.nativeEvent.layout.width)}>
              {boardWidth > 0 && activeBoard && (
                <ChessBoard
                  board={activeBoard}
                  selectedSquare={selectedSquare}
                  validMoves={validMoves}
                  lastMove={lastMove}
                  onSquarePress={handleSquarePress}
                  isFlipped={activeLesson.playerColor === 'b'}
                  isInteractive={
                    !isEngineThinking &&
                    !isSaving &&
                    !isLessonComplete &&
                    activeTurn === activeLesson.playerColor
                  }
                  maxBoardWidth={boardWidth}
                />
              )}
            </View>

            <View style={[styles.feedbackCard, isLessonComplete && styles.feedbackSuccess]}>
              {isEngineThinking ? (
                <View style={styles.thinkingRow}>
                  <ActivityIndicator color={colors.primary} />
                  <Text style={styles.feedbackText}>Arcane đang suy nghĩ...</Text>
                </View>
              ) : (
                <Text style={styles.feedbackText}>
                  {error || feedback || (activeTurn === activeLesson.playerColor ? 'Đến lượt bạn.' : 'Đến lượt Arcane.')}
                </Text>
              )}
            </View>

            <View style={styles.actions}>
              {isLessonComplete ? (
                <TouchableOpacity accessibilityRole="button" onPress={nextLesson} style={styles.primaryAction}>
                  <Text style={styles.primaryActionText}>
                    {activeLesson.chapter < (catalog?.length ?? 0) ? 'Bài tiếp theo →' : 'Hoàn thành giáo trình'}
                  </Text>
                </TouchableOpacity>
              ) : pendingCompletion ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={isSaving}
                  onPress={() => void saveCompletion(activeLesson, pendingCompletion)}
                  style={[styles.secondaryAction, isSaving && styles.disabled]}
                >
                  <Text style={styles.secondaryActionText}>{isSaving ? 'Đang lưu...' : 'Thử lưu lại'}</Text>
                </TouchableOpacity>
              ) : engineRetry ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={isEngineThinking}
                  onPress={retryPendingAction}
                  style={[styles.primaryAction, isEngineThinking && styles.disabled]}
                >
                  <Text style={styles.primaryActionText}>Thử lại nước Arcane</Text>
                </TouchableOpacity>
              ) : (
                <>
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => setIsHintVisible(value => !value)}
                    style={styles.secondaryAction}
                  >
                    <Text style={styles.secondaryActionText}>{isHintVisible ? 'Ẩn gợi ý' : 'Gợi ý'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityRole="button"
                    disabled={isEngineThinking || isSaving}
                    onPress={resetLesson}
                    style={[styles.secondaryAction, (isEngineThinking || isSaving) && styles.disabled]}
                  >
                    <Text style={styles.secondaryActionText}>Làm lại</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </Modal>
      )}
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: Palette) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, paddingBottom: SPACING.xxl },
  header: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, marginBottom: SPACING.lg },
  backButton: {
    width: 42, height: 42, borderRadius: BORDER_RADIUS.md, alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLORS.backgroundCard, borderWidth: 1, borderColor: COLORS.border,
  },
  backText: { color: COLORS.textPrimary, fontSize: 28, lineHeight: 30, fontWeight: FONT_WEIGHT.bold },
  headerCopy: { flex: 1 },
  title: { color: COLORS.textPrimary, fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.extrabold },
  subtitle: { color: COLORS.textMuted, fontSize: FONT_SIZE.xs, marginTop: 3 },
  stateCard: {
    padding: SPACING.lg, borderRadius: BORDER_RADIUS.lg, backgroundColor: COLORS.backgroundCard,
    borderWidth: 1, borderColor: COLORS.border, gap: SPACING.md,
  },
  centered: { alignItems: 'center' },
  stateTitle: { color: COLORS.textPrimary, fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.bold },
  bodyText: { color: COLORS.textSecondary, fontSize: FONT_SIZE.sm, lineHeight: 20 },
  actionButton: {
    minHeight: 46, justifyContent: 'center', alignItems: 'center', borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.primary, ...SHADOW.gold,
  },
  actionText: { color: '#1A1205', fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.extrabold },
  introCard: {
    padding: SPACING.lg, marginBottom: SPACING.md, borderRadius: BORDER_RADIUS.lg,
    backgroundColor: COLORS.backgroundCard, borderWidth: 1, borderColor: COLORS.border, gap: SPACING.sm,
  },
  introTitle: { color: COLORS.primary, fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.extrabold },
  progressText: { color: COLORS.accent, fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.bold },
  inlineError: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.md,
    padding: SPACING.md, marginBottom: SPACING.md, borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.accentRed + '15',
  },
  errorText: { color: COLORS.accentRed, fontSize: FONT_SIZE.xs, flex: 1 },
  retryText: { color: COLORS.primary, fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.bold },
  lessonCard: {
    padding: SPACING.lg, marginBottom: SPACING.md, borderRadius: BORDER_RADIUS.lg,
    backgroundColor: COLORS.backgroundCard, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.sm,
  },
  lessonCardLocked: { opacity: 0.6 },
  lessonHeading: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: SPACING.sm },
  lessonChapter: { color: COLORS.primary, fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.extrabold, letterSpacing: 0.7 },
  lessonStatus: { color: COLORS.textMuted, fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.bold },
  lessonStatusComplete: { color: COLORS.accentGreen },
  lessonTitle: { color: COLORS.textPrimary, fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.bold },
  lessonDescription: { color: COLORS.textSecondary, fontSize: FONT_SIZE.xs, lineHeight: 18, marginTop: SPACING.xs },
  lessonObjective: { color: COLORS.accent, fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold, marginTop: SPACING.sm },
  gameScreen: { flex: 1, paddingHorizontal: SPACING.lg, backgroundColor: COLORS.background },
  gameHeader: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingBottom: SPACING.md },
  gameIconButton: {
    width: 42, height: 42, borderRadius: BORDER_RADIUS.md, alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLORS.backgroundCard, borderWidth: 1, borderColor: COLORS.border,
  },
  gameIcon: { color: COLORS.textPrimary, fontSize: 26, lineHeight: 28, fontWeight: FONT_WEIGHT.bold },
  gameHeaderCopy: { flex: 1 },
  gameTitle: { color: COLORS.textPrimary, fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.extrabold },
  gameSubtitle: { color: COLORS.textMuted, fontSize: 9, fontWeight: FONT_WEIGHT.bold, marginTop: 3 },
  objectiveCard: {
    padding: SPACING.md, borderRadius: BORDER_RADIUS.md, backgroundColor: COLORS.backgroundCard,
    borderWidth: 1, borderColor: COLORS.border, gap: SPACING.xs,
  },
  objectiveLabel: { color: COLORS.primary, fontSize: 9, fontWeight: FONT_WEIGHT.extrabold, letterSpacing: 0.8 },
  objectiveText: { color: COLORS.textPrimary, fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold },
  hintText: { color: COLORS.accent, fontSize: FONT_SIZE.xs, lineHeight: 18, marginTop: SPACING.xs },
  boardArea: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' },
  feedbackCard: {
    minHeight: 48, paddingHorizontal: SPACING.md, justifyContent: 'center', borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.backgroundCard, borderWidth: 1, borderColor: COLORS.border, marginBottom: SPACING.md,
  },
  feedbackSuccess: { borderColor: COLORS.accentGreen },
  feedbackText: { color: COLORS.textSecondary, textAlign: 'center', fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold },
  thinkingRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: SPACING.sm },
  actions: { flexDirection: 'row', gap: SPACING.md },
  primaryAction: {
    flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.primary,
  },
  primaryActionText: { color: '#1A1205', fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.extrabold },
  secondaryAction: {
    flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.surfaceElevated, borderWidth: 1, borderColor: COLORS.border,
  },
  secondaryActionText: { color: COLORS.textPrimary, fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold },
  disabled: { opacity: 0.55 },
});
