import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, AppState, View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, Modal, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, LIGHT_COLORS } from '../../constants/arcane-colors';
import { SPACING, FONT_SIZE, FONT_WEIGHT, BORDER_RADIUS, SHADOW } from '../../constants/arcane-theme';
import { useArcaneThemeStore } from '../../store/arcaneThemeStore';
import { AppIcon } from '../../components/common/AppIcon';
import { ChessBoard } from '../../components/chess/ChessBoard';
import { BoardPosition } from '../../types/chess';
import {
  apiService,
  PuzzleProgressResponse,
  TacticalPuzzleDefinition,
} from '../../services/api/apiService';
import {
  getDailyPuzzleBoard,
  getDailyPuzzleLegalMoves,
  playDailyPuzzleMove,
} from '../../services/game/dailyPuzzle';
import { useAuthStore } from '../../store/authStore';

// ============================================================
// THEME (Dark / Light) - same pattern as Home & Modes screens
// ============================================================
type Palette = typeof COLORS;
const ThemeContext = React.createContext<{
  isDark: boolean;
  toggle: () => void;
  colors: Palette;
  styles: ReturnType<typeof makeStyles>;
} | null>(null);
const useTheme = () => React.useContext(ThemeContext)!;

// ============================================================
// DATA
// ============================================================
// ============================================================
// HEADER & TITLE
// ============================================================
const Header = () => {
  const { styles, isDark, toggle, colors } = useTheme();
  return (
    <View style={styles.header}>
      <View style={styles.row}>
        <View style={styles.logoBox}><Text style={styles.logoIcon}>♚</Text></View>
        <Text style={styles.logoText}>ARCANE CHESS</Text>
      </View>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
        style={styles.iconBtn}
        onPress={toggle}
      >
        <AppIcon name={isDark ? 'sun' : 'moon'} size={18} color={colors.primary} />
      </TouchableOpacity>
    </View>
  );
};

const TitleBar = ({ completed, total }: { completed: number; total: number }) => {
  const { styles } = useTheme();
  return (
    <View style={styles.titleBar}>
      <View style={styles.row}>
        <View style={styles.titleIcon}><Text style={{ fontSize: 18 }}>🧩</Text></View>
        <View>
          <Text style={styles.pageTitle}>HÀNH TRÌNH CHIẾN THUẬT</Text>
          <Text style={styles.pageSub}>12 chương · {completed}/{total} bài đã giải</Text>
        </View>
      </View>
    </View>
  );
};

// ============================================================
// STREAK
// ============================================================
const StreakCard = ({ progress }: { progress: PuzzleProgressResponse }) => {
  const { styles, colors } = useTheme();
  const todaySolved = progress.lastDailySolvedOn === progress.today;
  return (
    <View style={styles.card}>
      <View style={styles.cardHeadRow}>
        <Text style={styles.streakTitle}>🔥 CHUỖI {progress.currentStreak} NGÀY GIẢI ĐỐ</Text>
        <Text style={styles.streakNote}>
          Hôm nay: {todaySolved ? 'Đã giải' : 'Chưa giải'}
        </Text>
      </View>
      <View style={styles.streakStats}>
        <Text style={styles.streakStatText}>Kỷ lục cao nhất</Text>
        <Text style={[styles.streakRecord, { color: colors.accent }]}>{progress.bestStreak} ngày</Text>
      </View>
    </View>
  );
};

// ============================================================
// DAILY PUZZLE
// ============================================================
const formatDate = (dateKey: string) => {
  const [year, month, day] = dateKey.split('-');
  return `${day}/${month}/${year}`;
};

const DailyPuzzle = ({ puzzle, date, isSolved, onStart }: {
  puzzle: TacticalPuzzleDefinition;
  date: string;
  isSolved: boolean;
  onStart: () => void;
}) => {
  const { styles } = useTheme();
  const [boardWidth, setBoardWidth] = useState(0);
  const board = useMemo(() => getDailyPuzzleBoard(puzzle.fen), [puzzle.fen]);

  return (
    <View style={styles.card}>
      <View style={styles.cardHeadRow}>
        <Text style={styles.dailyTitle}>♟ THẾ CỜ NGÀY · {formatDate(date)}</Text>
        <View style={styles.legendTag}><Text style={styles.legendTagText}>{puzzle.difficulty.toUpperCase()}</Text></View>
      </View>

      <View style={styles.boardWrap}>
        <View
          style={styles.board}
          onLayout={event => setBoardWidth(event.nativeEvent.layout.width)}
        >
          {boardWidth > 0 && (
            <ChessBoard
              board={board}
              selectedSquare={null}
              validMoves={[]}
              lastMove={null}
              onSquarePress={() => undefined}
              isInteractive={false}
              maxBoardWidth={boardWidth}
            />
          )}
        </View>
      </View>

      <Text style={styles.turnText}>{puzzle.theme.toUpperCase()}</Text>
      <Text style={styles.dailyDesc}>
        {puzzle.prompt}
      </Text>

      <TouchableOpacity
        accessibilityRole="button"
        style={styles.startBtn}
        activeOpacity={0.85}
        onPress={onStart}
      >
        <Text style={styles.startText}>
          {isSolved ? '✓  BÀI HÔM NAY ĐÃ GIẢI' : '▶  BẮT ĐẦU GIẢI CỜ'}
          {!isSolved && <Text style={styles.startSub}> (~2 phút)</Text>}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const PuzzleGameModal = ({
  visible,
  puzzle,
  dailyDate,
  puzzleIndex,
  puzzleCount,
  saveError,
  onClose,
  onSolved,
  onNext,
}: {
  visible: boolean;
  puzzle: TacticalPuzzleDefinition;
  dailyDate: string | null;
  puzzleIndex: number;
  puzzleCount: number;
  saveError: string | null;
  onClose: () => void;
  onSolved: (puzzleId: string, solutionUci: string, isDaily: boolean) => Promise<boolean>;
  onNext: () => void;
}) => {
  const { styles, colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [fen, setFen] = useState(puzzle.fen);
  const [selectedSquare, setSelectedSquare] = useState<BoardPosition | null>(null);
  const [lastMove, setLastMove] = useState<{ from: BoardPosition; to: BoardPosition } | null>(null);
  const [boardWidth, setBoardWidth] = useState(0);
  const [isSolved, setIsSolved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [pendingSolution, setPendingSolution] = useState<string | null>(null);
  const [isHintVisible, setIsHintVisible] = useState(false);
  const [feedback, setFeedback] = useState('Chọn một quân trắng để xem các nước đi hợp lệ.');
  const board = useMemo(() => getDailyPuzzleBoard(fen), [fen]);
  const validMoves = useMemo(
    () => selectedSquare ? getDailyPuzzleLegalMoves(fen, selectedSquare) : [],
    [fen, selectedSquare],
  );

  useEffect(() => {
    if (!visible) return;
    setFen(puzzle.fen);
    setSelectedSquare(null);
    setLastMove(null);
    setIsSolved(false);
    setIsSaving(false);
    setPendingSolution(null);
    setIsHintVisible(false);
    setFeedback('Chọn một quân trắng để xem các nước đi hợp lệ.');
  }, [puzzle.id, puzzle.fen, visible]);

  const saveSolution = async (solutionUci: string) => {
    setIsSaving(true);
    const saved = await onSolved(puzzle.id, solutionUci, Boolean(dailyDate));
    setIsSaving(false);
    if (!saved) {
      setFeedback('Đã giải đúng nhưng chưa lưu được. Hãy thử lưu lại.');
      return;
    }
    setIsSolved(true);
    setPendingSolution(null);
    setFeedback('Chính xác! Tiến độ đã được lưu vào tài khoản.');
  };

  const handleSquarePress = (position: BoardPosition) => {
    if (isSolved || isSaving || pendingSolution) return;

    const isLegalDestination = validMoves.some(
      move => move.row === position.row && move.col === position.col,
    );
    if (selectedSquare && isLegalDestination) {
      const move = playDailyPuzzleMove(fen, selectedSquare, position);
      setSelectedSquare(null);
      if (
        !move ||
        move.uci !== puzzle.solution ||
        (puzzle.requiresCheckmate && !move.isCheckmate)
      ) {
        setFeedback('Nước đi hợp lệ, nhưng chưa phải lời giải. Hãy thử lại.');
        return;
      }

      setFen(move.fen);
      setLastMove({ from: selectedSquare, to: position });
      setPendingSolution(move.uci);
      setFeedback('Chính xác! Đang lưu tiến độ...');
      void saveSolution(move.uci);
      return;
    }

    if (board[position.row]?.[position.col]?.color === 'white') {
      setSelectedSquare(position);
      setFeedback('Chọn ô được đánh dấu để đi quân.');
      return;
    }

    setFeedback(selectedSquare
      ? 'Ô này không phải nước đi hợp lệ. Chọn một ô được đánh dấu.'
      : 'Hãy chọn một quân trắng.');
  };

  const resetPuzzle = () => {
    setFen(puzzle.fen);
    setSelectedSquare(null);
    setLastMove(null);
    setIsSolved(false);
    setPendingSolution(null);
    setIsSaving(false);
    setIsHintVisible(false);
    setFeedback('Chọn một quân trắng để xem các nước đi hợp lệ.');
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.puzzleGameScreen,
          { paddingTop: insets.top + SPACING.md, paddingBottom: insets.bottom + SPACING.md },
        ]}
      >
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={colors.background}
        />
        <View style={styles.puzzleGameHeader}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quay lại trang giải đố"
            onPress={onClose}
            style={styles.puzzleGameIconButton}
          >
            <Text style={styles.puzzleGameIcon}>‹</Text>
          </Pressable>
          <View style={styles.puzzleGameHeaderTitle}>
            <Text style={styles.puzzleGameTitle}>
              {dailyDate ? `THẾ CỜ NGÀY · ${formatDate(dailyDate)}` : puzzle.title.toUpperCase()}
            </Text>
            <Text style={styles.puzzleGameSubtitle}>
              CHƯƠNG {puzzle.chapter}/12 · {puzzle.difficulty.toUpperCase()}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đặt lại bài giải"
            disabled={isSaving}
            onPress={resetPuzzle}
            style={[styles.puzzleGameIconButton, isSaving && styles.puzzleButtonDisabled]}
          >
            <Text style={styles.puzzleGameIcon}>↻</Text>
          </Pressable>
        </View>

        <View style={styles.puzzlePrompt}>
          <Text style={styles.puzzlePromptLabel}>NHIỆM VỤ</Text>
          <Text style={styles.puzzlePromptText}>{puzzle.prompt}</Text>
        </View>
        {isHintVisible && (
          <View style={styles.puzzleHint}>
            <Text style={styles.puzzlePromptLabel}>GỢI Ý</Text>
            <Text style={styles.puzzleHintText}>{puzzle.hint}</Text>
          </View>
        )}

        <View
          testID="puzzle-board-area"
          style={styles.puzzleGameBoardArea}
          onLayout={event => setBoardWidth(event.nativeEvent.layout.width)}
        >
          {boardWidth > 0 && (
            <ChessBoard
              board={board}
              selectedSquare={selectedSquare}
              validMoves={validMoves}
              lastMove={lastMove}
              onSquarePress={handleSquarePress}
              isInteractive={!isSolved && !isSaving && !pendingSolution}
              maxBoardWidth={boardWidth}
            />
          )}
        </View>

        <View style={styles.puzzleGameFooter}>
          <View style={[styles.puzzleResult, isSolved && styles.puzzleResultSuccess]}>
            <Text style={[styles.puzzleFeedback, { color: isSolved ? colors.accentGreen : colors.textSecondary }]}>
              {saveError || feedback}
            </Text>
          </View>
          <View style={styles.puzzleGameActions}>
            {isSolved ? (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={onNext}
                style={styles.puzzleResetButton}
              >
                <Text style={styles.puzzleResetText}>
                  {puzzleIndex + 1 < puzzleCount ? 'Bài tiếp theo →' : 'Hoàn thành hành trình'}
                </Text>
              </TouchableOpacity>
            ) : pendingSolution ? (
              <TouchableOpacity
                accessibilityRole="button"
                disabled={isSaving}
                onPress={() => void saveSolution(pendingSolution)}
                style={[styles.puzzleResetButton, isSaving && styles.puzzleButtonDisabled]}
              >
                <Text style={styles.puzzleResetText}>{isSaving ? 'Đang lưu...' : 'Thử lưu lại'}</Text>
              </TouchableOpacity>
            ) : (
              <>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Hiện gợi ý"
                  onPress={() => setIsHintVisible(value => !value)}
                  style={styles.puzzleResetButton}
                >
                  <Text style={styles.puzzleResetText}>{isHintVisible ? 'Ẩn gợi ý' : 'Gợi ý'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={isSaving}
                  onPress={resetPuzzle}
                  style={[styles.puzzleResetButton, isSaving && styles.puzzleButtonDisabled]}
                >
                  <Text style={styles.puzzleResetText}>Thử lại</Text>
                </TouchableOpacity>
              </>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              onPress={onClose}
              style={styles.puzzleExitButton}
            >
              <Text style={styles.puzzleExitText}>Thoát bài</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const PuzzleCollection = ({ progress, puzzles, onStart }: {
  progress: PuzzleProgressResponse;
  puzzles: TacticalPuzzleDefinition[];
  onStart: (puzzle: TacticalPuzzleDefinition) => void;
}) => {
  const { styles, colors } = useTheme();
  const completed = new Set(progress.completedPuzzleIds);
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>📚 LỘ TRÌNH 12 CHƯƠNG</Text>
        <Text style={styles.sectionNote}>{puzzles.length} bài</Text>
      </View>
      {puzzles.map((puzzle, index) => {
        const isSolved = completed.has(puzzle.id);
        const isUnlocked = isSolved || progress.unlockedPuzzleId === puzzle.id;
        const statusStyle = isSolved
          ? styles.puzzleListCompleted
          : isUnlocked ? styles.puzzleListUnlocked : styles.puzzleListLocked;
        return (
          <View key={puzzle.id} style={styles.card}>
            <View style={styles.cardHeadRow}>
              <Text style={styles.chapterLabel}>CHƯƠNG {puzzle.chapter}</Text>
              <Text style={[styles.chapterStatus, {
                color: isSolved ? colors.primary : isUnlocked ? colors.accentBlue : colors.textMuted,
              }]}>
                {isSolved ? 'Hoàn thành' : isUnlocked ? 'Đang mở' : 'Đã khóa'}
              </Text>
            </View>
            <Text style={styles.chapterTitle}>{puzzle.chapterTitle}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Chương ${puzzle.chapter}: ${puzzle.title}${isSolved ? ', đã giải' : isUnlocked ? ', đã mở khóa' : ', chưa mở khóa'}`}
              accessibilityState={{ disabled: !isUnlocked }}
              disabled={!isUnlocked}
              onPress={() => onStart(puzzle)}
              style={styles.puzzleListItem}
            >
              <View style={[styles.puzzleListNumber, statusStyle]}>
                <Text style={[
                  styles.puzzleListNumberText,
                  isSolved && styles.puzzleListCompletedNumberText,
                  !isUnlocked && styles.puzzleListLockedText,
                ]}>
                  {isSolved ? '✓' : puzzle.chapter}
                </Text>
              </View>
              <View style={styles.puzzleListInfo}>
                <Text style={[
                  styles.puzzleListTitle,
                  isSolved && styles.puzzleListCompletedText,
                  isUnlocked && !isSolved && styles.puzzleListUnlockedText,
                  !isUnlocked && styles.puzzleListLockedText,
                ]}>{puzzle.title}</Text>
                <Text style={[
                  styles.puzzleListMeta,
                  isSolved && styles.puzzleListCompletedText,
                  isUnlocked && !isSolved && styles.puzzleListUnlockedText,
                  !isUnlocked && styles.puzzleListLockedText,
                ]}>
                  {puzzle.theme} · {puzzle.difficulty}
                </Text>
              </View>
              <Text style={[styles.puzzleListAction, {
                color: isSolved ? colors.primary : isUnlocked ? colors.accentBlue : colors.textMuted,
              }]}>
                {isSolved ? 'Đã giải' : isUnlocked ? 'Giải ›' : 'Đã khóa'}
              </Text>
            </TouchableOpacity>
            {!isUnlocked && (
              <Text style={styles.chapterLockNote}>Giải chương trước để mở khóa bài này.</Text>
            )}
          </View>
        );
      })}
    </View>
  );
};

// ============================================================
// TAB BAR
// ============================================================
// ============================================================
// SCREEN
// ============================================================
const PuzzleScreen = () => {
  const isDark = useArcaneThemeStore(state => state.isDark);
  const toggleTheme = useArcaneThemeStore(state => state.toggleTheme);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const isGuest = useAuthStore(state => state.isGuest);
  const userId = useAuthStore(state => state.userId);
  const exitGuestMode = useAuthStore(state => state.exitGuestMode);
  const [catalog, setCatalog] = useState<TacticalPuzzleDefinition[] | null>(null);
  const [storedProgress, setStoredProgress] = useState<PuzzleProgressResponse | null>(null);
  const [progressOwner, setProgressOwner] = useState<string | null>(null);
  const [isProgressLoading, setIsProgressLoading] = useState(true);
  const [progressError, setProgressError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [isPuzzleOpen, setIsPuzzleOpen] = useState(false);
  const [activePuzzle, setActivePuzzle] = useState<TacticalPuzzleDefinition | null>(null);
  const [dailyDate, setDailyDate] = useState<string | null>(null);
  const progress = progressOwner === userId ? storedProgress : null;
  const shouldShowProgressLoading = isProgressLoading || (
    isAuthenticated && Boolean(userId) && (!progress || !catalog) && !progressError
  );
  const dailyPuzzle = progress && catalog
    ? catalog.find(puzzle => puzzle.id === progress.dailyPuzzleId) ?? null
    : null;
  const puzzleIndex = catalog && activePuzzle
    ? catalog.findIndex(puzzle => puzzle.id === activePuzzle.id)
    : -1;
  const colors: Palette = isDark ? COLORS : LIGHT_COLORS;
  const styles = React.useMemo(() => makeStyles(colors), [isDark]);
  const ctx = React.useMemo(
    () => ({ isDark, toggle: toggleTheme, colors, styles }),
    [isDark, styles, toggleTheme],
  );

  useEffect(() => {
    if (!isAuthenticated || !userId) {
      setStoredProgress(null);
      setProgressOwner(null);
      setCatalog(null);
      setProgressError(null);
      setIsProgressLoading(false);
      return;
    }

    let active = true;
    setIsProgressLoading(true);
    setProgressError(null);
    Promise.all([
      apiService.getPuzzleProgress(),
      apiService.getPuzzleCatalog(),
    ]).then(([progressResponse, catalogResponse]) => {
      if (!active) return;
      if (!catalogResponse.data) {
        setProgressError(catalogResponse.error || 'Không thể tải giáo trình chiến thuật.');
        return;
      }
      setCatalog(catalogResponse.data.puzzles);
      if (!progressResponse.data) {
        setProgressError(progressResponse.error || 'Không thể tải tiến độ giải đố.');
        return;
      }
      setStoredProgress(progressResponse.data);
      setProgressOwner(userId);
    }).catch(error => {
      if (active) setProgressError(error instanceof Error ? error.message : 'Không thể tải tiến độ giải đố.');
    }).finally(() => {
      if (active) setIsProgressLoading(false);
    });

    return () => {
      active = false;
    };
  }, [isAuthenticated, retryCount, userId]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let timeout: ReturnType<typeof setTimeout>;
    const scheduleUtcRefresh = () => {
      const now = new Date();
      const nextUtcMidnight = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() + 1,
      ) + 1000;
      timeout = setTimeout(() => {
        setRetryCount(count => count + 1);
        scheduleUtcRefresh();
      }, Math.max(1000, nextUtcMidnight - now.getTime()));
    };
    scheduleUtcRefresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') setRetryCount(count => count + 1);
    });
    return () => {
      clearTimeout(timeout);
      subscription.remove();
    };
  }, [isAuthenticated]);

  const savePuzzleSolution = async (
    puzzleId: string,
    solutionUci: string,
    isDaily: boolean,
  ): Promise<boolean> => {
    if (!userId || !isAuthenticated) return false;
    setSaveError(null);
    const response = await apiService.completePuzzle(puzzleId, solutionUci, isDaily);
    if (!response.data) {
      setSaveError(response.error || 'Không thể lưu tiến độ. Hãy thử lại.');
      return false;
    }
    setStoredProgress(response.data);
    setProgressOwner(userId);
    return true;
  };

  const openPuzzle = (puzzle: TacticalPuzzleDefinition, selectedDailyDate: string | null = null) => {
    setActivePuzzle(puzzle);
    setDailyDate(selectedDailyDate);
    setSaveError(null);
    setIsPuzzleOpen(true);
  };

  const handleNextPuzzle = () => {
    const nextPuzzle = catalog?.[puzzleIndex + 1];
    if (!nextPuzzle) {
      setIsPuzzleOpen(false);
      return;
    }
    setActivePuzzle(nextPuzzle);
    setDailyDate(null);
  };

  return (
    <ThemeContext.Provider value={ctx}>
      <View style={styles.container}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.backgroundDark} />
        <Header />
        {!isAuthenticated ? (
          <View style={styles.accountGate}>
            <Text style={styles.accountGateTitle}>Đăng nhập để lưu tiến độ</Text>
            <Text style={styles.accountGateText}>
              Chuỗi ngày và bài đã mở khóa được đồng bộ riêng cho tài khoản Supabase của bạn.
            </Text>
            {isGuest && (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={exitGuestMode}
                style={styles.startBtn}
              >
                <Text style={styles.startText}>ĐĂNG NHẬP</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : shouldShowProgressLoading ? (
          <View style={styles.progressState}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.progressStateText}>Đang tải tiến độ từ máy chủ...</Text>
          </View>
        ) : !progress ? (
          <View style={styles.accountGate}>
            <Text style={styles.accountGateTitle}>Không tải được tiến độ</Text>
            <Text style={styles.accountGateText}>{progressError || 'Vui lòng thử lại.'}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setRetryCount(count => count + 1)}
              style={styles.startBtn}
            >
              <Text style={styles.startText}>THỬ LẠI</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {catalog && <TitleBar completed={progress.completedPuzzleIds.length} total={catalog.length} />}
            {progressError && (
              <View style={styles.progressError}>
                <Text style={styles.progressErrorText}>{progressError}</Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => setRetryCount(count => count + 1)}
                >
                  <Text style={styles.progressRetry}>Thử lại</Text>
                </TouchableOpacity>
              </View>
            )}
            {dailyPuzzle && catalog ? (
              <>
                <StreakCard progress={progress} />
                <DailyPuzzle
                  puzzle={dailyPuzzle}
                  date={progress.today}
                  isSolved={progress.lastDailySolvedOn === progress.today}
                  onStart={() => openPuzzle(dailyPuzzle, progress.today)}
                />
                <PuzzleCollection
                  progress={progress}
                  puzzles={catalog}
                  onStart={puzzle => openPuzzle(puzzle)}
                />
              </>
            ) : (
              <View style={styles.progressError}>
                <Text style={styles.progressErrorText}>Máy chủ trả về mã bài giải đố không hợp lệ.</Text>
              </View>
            )}
            <View style={{ height: 100 }} />
          </ScrollView>
        )}
        {activePuzzle && (
          <PuzzleGameModal
            visible={isPuzzleOpen}
            puzzle={activePuzzle}
            dailyDate={dailyDate}
            puzzleIndex={puzzleIndex}
            puzzleCount={catalog?.length ?? 0}
            saveError={saveError}
            onClose={() => setIsPuzzleOpen(false)}
            onSolved={savePuzzleSolution}
            onNext={handleNextPuzzle}
          />
        )}
      </View>
    </ThemeContext.Provider>
  );
};

// `COLORS` param intentionally shadows the import so styles follow the active theme.
const makeStyles = (COLORS: Palette) => StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.md },
  row: { flexDirection: 'row', alignItems: 'center' },
  accentText: { color: COLORS.accent },

  // header
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: SPACING.lg, paddingBottom: SPACING.md, paddingTop: SPACING.xxl + 20,
    backgroundColor: COLORS.backgroundDark, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  logoBox: {
    width: 34, height: 34, borderRadius: BORDER_RADIUS.sm, backgroundColor: COLORS.backgroundCard,
    borderWidth: 1, borderColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', marginRight: SPACING.sm,
  },
  logoIcon: { fontSize: 18, color: COLORS.primary },
  logoText: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.extrabold, color: COLORS.primary, letterSpacing: 1.5 },
  pill: {
    backgroundColor: COLORS.backgroundCard, borderRadius: BORDER_RADIUS.full, borderWidth: 1,
    borderColor: COLORS.accent + '55', paddingHorizontal: SPACING.sm, paddingVertical: SPACING.xs, marginRight: SPACING.sm,
  },
  pillText: { fontSize: FONT_SIZE.xs, color: COLORS.accent, fontWeight: FONT_WEIGHT.bold },
  iconBtn: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.backgroundCard,
    justifyContent: 'center', alignItems: 'center', marginRight: SPACING.sm,
  },

  // title
  titleBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.lg },
  titleIcon: {
    width: 38, height: 38, borderRadius: BORDER_RADIUS.md, backgroundColor: COLORS.primary + '25',
    borderWidth: 1, borderColor: COLORS.primary + '55', justifyContent: 'center', alignItems: 'center', marginRight: SPACING.md,
  },
  pageTitle: { fontSize: FONT_SIZE.xl, color: COLORS.textPrimary, fontWeight: FONT_WEIGHT.extrabold },
  pageSub: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted, marginTop: 1 },
  chapterLabel: { color: COLORS.primary, fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.extrabold, letterSpacing: 0.8 },
  chapterTitle: { color: COLORS.textPrimary, fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.bold, marginBottom: SPACING.sm },
  chapterStatus: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.bold },
  chapterLockNote: { color: COLORS.textMuted, fontSize: FONT_SIZE.xs, marginTop: SPACING.sm },

  // generic card
  card: {
    backgroundColor: COLORS.backgroundCard, borderRadius: BORDER_RADIUS.xl, borderWidth: 1,
    borderColor: COLORS.border, padding: SPACING.lg, marginBottom: SPACING.md, ...SHADOW.sm,
  },
  cardHeadRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },

  // streak
  streakTitle: { fontSize: 10, fontWeight: FONT_WEIGHT.extrabold, color: COLORS.primary, letterSpacing: 0.5, flex: 1 },
  streakNote: { fontSize: 10, color: COLORS.textMuted },
  streakStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.md,
  },
  streakStatText: { color: COLORS.textMuted, fontSize: FONT_SIZE.xs },
  streakRecord: { fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.extrabold },
  accountGate: { flex: 1, justifyContent: 'center', padding: SPACING.xl, gap: SPACING.md },
  accountGateTitle: { color: COLORS.textPrimary, fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.extrabold, textAlign: 'center' },
  accountGateText: { color: COLORS.textSecondary, fontSize: FONT_SIZE.sm, lineHeight: 20, textAlign: 'center' },
  progressState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACING.md },
  progressStateText: { color: COLORS.textSecondary, fontSize: FONT_SIZE.sm },
  progressError: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.accentRed + '15',
  },
  progressErrorText: { color: COLORS.accentRed, fontSize: FONT_SIZE.xs, flex: 1 },
  progressRetry: { color: COLORS.primary, fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.bold },

  // daily puzzle
  dailyTitle: { fontSize: 11, fontWeight: FONT_WEIGHT.extrabold, color: COLORS.textPrimary, letterSpacing: 0.5 },
  legendTag: {
    backgroundColor: COLORS.accentRed + '22', borderRadius: BORDER_RADIUS.xs, borderWidth: 1,
    borderColor: COLORS.accentRed + '66', paddingHorizontal: 6, paddingVertical: 2,
  },
  legendTagText: { fontSize: 8, fontWeight: FONT_WEIGHT.extrabold, color: COLORS.accentRed },
  boardWrap: { alignItems: 'center', width: '100%', marginBottom: SPACING.md },
  board: { width: '100%', alignItems: 'center' },
  turnText: { fontSize: 11, fontWeight: FONT_WEIGHT.extrabold, color: COLORS.accent, textAlign: 'center', letterSpacing: 0.5 },
  puzzleFeedback: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold, textAlign: 'center', marginTop: SPACING.xs },
  dailyDesc: { fontSize: FONT_SIZE.sm, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 18, marginVertical: SPACING.md },
  puzzleGameScreen: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    backgroundColor: COLORS.background,
  },
  puzzleGameHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingBottom: SPACING.lg,
  },
  puzzleGameIconButton: {
    width: 44,
    height: 44,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.backgroundCard,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  puzzleGameIcon: { color: COLORS.textPrimary, fontSize: 28, lineHeight: 30, fontWeight: FONT_WEIGHT.bold },
  puzzleGameHeaderTitle: { flex: 1, minWidth: 0 },
  puzzleGameTitle: { color: COLORS.textPrimary, fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.extrabold },
  puzzleGameSubtitle: { color: COLORS.textMuted, fontSize: 9, fontWeight: FONT_WEIGHT.bold, marginTop: 3 },
  puzzlePrompt: {
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.backgroundCard,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  puzzleHint: {
    marginTop: SPACING.sm,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.accent + '15',
    borderWidth: 1,
    borderColor: COLORS.accent + '55',
  },
  puzzleHintText: { color: COLORS.textSecondary, fontSize: FONT_SIZE.xs, lineHeight: 18, marginTop: 4 },
  puzzlePromptLabel: { color: COLORS.primary, fontSize: 9, fontWeight: FONT_WEIGHT.extrabold, letterSpacing: 1 },
  puzzlePromptText: { color: COLORS.textPrimary, fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.semibold, marginTop: 4 },
  puzzleGameBoardArea: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  puzzleGameFooter: { gap: SPACING.md, paddingTop: SPACING.sm },
  puzzleResult: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.backgroundCard,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  puzzleResultSuccess: { borderColor: COLORS.accentGreen },
  puzzleGameActions: { flexDirection: 'row', gap: SPACING.md },
  puzzleResetButton: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  puzzleButtonDisabled: { opacity: 0.55 },
  puzzleResetText: { color: COLORS.textPrimary, fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold },
  puzzleExitButton: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.primary,
  },
  puzzleExitText: { color: '#1A1205', fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.extrabold },
  startBtn: { backgroundColor: COLORS.primary, borderRadius: BORDER_RADIUS.lg, paddingVertical: SPACING.lg, alignItems: 'center', ...SHADOW.gold },
  startText: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.extrabold, color: '#1A1205', letterSpacing: 0.5 },
  startSub: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.medium },

  // sections
  section: { marginTop: SPACING.sm, marginBottom: SPACING.lg },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  sectionTitle: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.extrabold, color: COLORS.textPrimary, letterSpacing: 0.5 },
  sectionNote: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  puzzleListItem: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.md },
  puzzleListItemBorder: { borderTopWidth: 1, borderTopColor: COLORS.border },
  puzzleListNumber: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.surface,
    borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center',
  },
  puzzleListCompleted: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  puzzleListUnlocked: { backgroundColor: COLORS.accentBlue + '22', borderColor: COLORS.accentBlue },
  puzzleListLocked: { backgroundColor: COLORS.surface, borderColor: COLORS.border },
  puzzleListNumberText: { color: COLORS.primary, fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.extrabold },
  puzzleListCompletedNumberText: { color: '#1A1205' },
  puzzleListCompletedText: { color: COLORS.primary },
  puzzleListUnlockedText: { color: COLORS.accentBlue },
  puzzleListLockedText: { color: COLORS.textMuted },
  puzzleListInfo: { flex: 1, gap: 3 },
  puzzleListTitle: { color: COLORS.textPrimary, fontSize: FONT_SIZE.sm, fontWeight: FONT_WEIGHT.bold },
  puzzleListMeta: { color: COLORS.textMuted, fontSize: FONT_SIZE.xs },
  puzzleListAction: { fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.extrabold },

});

export default PuzzleScreen;
