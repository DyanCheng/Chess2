// ============================================================
// GameScreen - Main gameplay screen (PvP / PvE)
// ============================================================

import React, { useEffect, useMemo } from 'react';
import { View, StyleSheet, Alert, Text, Pressable, useWindowDimensions } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, SPACING } from '../../constants/theme';
import { RootStackParamList } from '../../navigation/types';
import { useGame } from '../../hooks/useGame';
import { usePlayerStore } from '../../store/playerStore';
import { BOT_LEVELS } from '../../constants/game';

import { ChessBoard } from '../../components/chess/ChessBoard';
import { PlayerInfoBar } from '../../components/game/PlayerInfoBar';
import { CardHand } from '../../components/cards/CardHand';
import { GameOverModal } from '../../components/game/GameOverModal';
import { GradientButton } from '../../components/common/GradientButton';
import { fromAlgebraic } from '../../utils/chessUtils';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AppIcon } from '../../components/common/AppIcon';

type GameScreenRouteProp = RouteProp<RootStackParamList, 'GamePvE' | 'GameLocal'>;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export const GameScreen: React.FC = () => {
  const { legacyColors: COLORS } = useAppTheme();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<GameScreenRouteProp>();
  const { profile } = usePlayerStore();
  const [boardFlipped, setBoardFlipped] = React.useState(false);
  const [pendingAction, setPendingAction] = React.useState<'draw' | 'resign' | null>(null);
  const { width, height } = useWindowDimensions();
  const maxBoardWidth = Math.max(160, Math.min(width - 40, height - 440));
  const compactLayout = height < 720;
  
  const {
    gameId, mode, status, board, currentTurn, playerColor,
    validMoves, selectedSquare, lastMove, inCheck, timer, whiteHP, blackHP,
    playerCards, activeEffects, selectedCard, targetingCard, cardError, revealedMove, showGameOverModal, gameResult,
    startPvPGame, startBotGame, startLocalGame, selectSquare, selectCard, useCard,
    agreeDraw, resignGame, resetGame, isPlayerTurn, moveCount
  } = useGame();

  // Initialize game on mount
  useEffect(() => {
    // Start a route-specific game every time this screen is opened. Reusing an
    // old Zustand gameId could otherwise skip local-game initialization.
    if (route.name === 'GameLocal') {
      startLocalGame();
    } else {
      const botId = route.params?.botId || BOT_LEVELS[0].id;
      const bot = BOT_LEVELS.find(b => b.id === botId);
      if (bot) startBotGame(bot);
    }
  }, []);

  const handleResign = () => setPendingAction('resign');

  const handleAgreeDraw = () => setPendingAction('draw');

  const confirmPendingAction = () => {
    const action = pendingAction;
    setPendingAction(null);
    requestAnimationFrame(() => {
      if (status !== 'playing') return;
      if (action === 'draw') agreeDraw();
      if (action === 'resign') resignGame();
    });
  };

  const handlePlayAgain = () => {
    resetGame();
    if (route.name === 'GameLocal') {
      startLocalGame();
    } else if (route.name === 'GamePvE') {
      const botId = route.params?.botId || BOT_LEVELS[0].id;
      const bot = BOT_LEVELS.find(b => b.id === botId);
      if (bot) startBotGame(bot);
    } else {
      startPvPGame();
    }
  };

  const handleGoHome = () => {
    resetGame();
    navigation.navigate('MainTabs', { screen: 'Home' });
  };

  const handleExitMatch = () => {
    Alert.alert(
      'Thoát trận',
      'Ván đấu sẽ bị hủy, không được ghi vào lịch sử và không nhận thưởng. Bạn có muốn thoát?',
      [
        { text: 'Ở lại', style: 'cancel' },
        {
          text: 'Thoát trận',
          style: 'destructive',
          onPress: () => {
            resetGame();
            navigation.navigate('MainTabs', { screen: 'Home' });
          },
        },
      ],
    );
  };

  const openSettings = () => navigation.navigate('MainTabs', { screen: 'Settings' });
  const openProfile = () => navigation.navigate('MainTabs', { screen: 'Profile' });

  const isLocalGame = mode === 'local';
  if ((!profile && !isLocalGame) || status === 'waiting') {
    return <View style={styles.safeArea} />; // Loading state
  }

  // Determine opponent info based on mode
  const botInfo = mode === 'pve' ? BOT_LEVELS.find(b => b.id === route.params?.botId) : null;
  const opponentName = isLocalGame ? 'Người chơi Đen' : mode === 'pve' ? botInfo?.name || 'Bot' : 'Opponent';
  const opponentRating = mode === 'pve' ? botInfo?.rating || 1000 : 1000;
  const opponentLevel = mode === 'pve' ? botInfo?.level || 1 : 1;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.background} />
      
      <View style={[styles.container, compactLayout && styles.compactContainer]}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Thoát trận"
            onPress={handleExitMatch}
            style={styles.headerButton}
          >
            <Text style={styles.headerButtonText}>×</Text>
          </Pressable>
          <View style={styles.headerTitle}>
            <Text style={styles.screenTitle} numberOfLines={1}>Đấu trường Ma Pháp</Text>
            <Text style={styles.screenSubtitle}>{isLocalGame ? 'Hai người · cùng điện thoại' : `Chế độ ${mode === 'pve' ? 'bot' : 'PvP'} · ${opponentName}`}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cài đặt"
            onPress={openSettings}
            style={styles.headerButton}
          >
            <AppIcon name="settings" size={18} color={COLORS.primary} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hồ sơ"
            onPress={openProfile}
            style={styles.headerButton}
          >
            <AppIcon name="profile" size={18} color={COLORS.primary} />
          </Pressable>
        </View>

        <View style={styles.modeBar}>
          <Text style={styles.modeText}>{isLocalGame ? '♟  HAI NGƯỜI MỘT MÁY' : '⚔  ĐẤU VỚI MÁY'}</Text>
          <Text style={styles.modeDetail}>{isLocalGame ? 'CÙNG THIẾT BỊ' : `CẤP ${opponentLevel}`}</Text>
        </View>

        {/* Opponent Info (Top) */}
        <View style={[styles.topSection, compactLayout && styles.compactSection]}>
          <PlayerInfoBar
            username={opponentName}
            level={opponentLevel}
            rating={opponentRating}
            hp={playerColor === 'white' ? blackHP : whiteHP}
            time={playerColor === 'white' ? timer.blackTime : timer.whiteTime}
            isCurrentTurn={isLocalGame ? currentTurn === 'black' : currentTurn !== playerColor}
            isOpponent={true}
          />
        </View>

        {/* Chess Board (Center) */}
        <View style={styles.boardSection}>
          <ChessBoard
            board={board}
            maxBoardWidth={maxBoardWidth}
            selectedSquare={selectedSquare}
            validMoves={validMoves}
            effectSquares={activeEffects
              .filter(effect => effect.isActive && effect.targetSquare)
              .map(effect => fromAlgebraic(effect.targetSquare!))}
            lastMove={lastMove}
            onSquarePress={selectSquare}
            isFlipped={boardFlipped ? playerColor !== 'black' : playerColor === 'black'}
            isInteractive={(isLocalGame || isPlayerTurn) && status === 'playing'}
          />
        </View>

        <View style={styles.turnBar}>
          <Text style={[styles.turnDot, isPlayerTurn && styles.playerTurnDot]}>●</Text>
          <Text style={styles.turnText}>
            {status === 'finished' ? 'VÁN ĐẤU ĐÃ KẾT THÚC' : isLocalGame ? currentTurn === 'white' ? 'LƯỢT NGƯỜI TRẮNG' : 'LƯỢT NGƯỜI ĐEN' : isPlayerTurn ? 'LƯỢT CỦA BẠN' : 'BOT ĐANG ĐI'}
          </Text>
          <Text style={styles.moveCount}>NƯỚC {moveCount}</Text>
        </View>
        {revealedMove && !isLocalGame && (
          <Text style={styles.revealedMove}>
            Thiên Nhãn: đối thủ sắp đi {String.fromCharCode(97 + revealedMove.from.col)}{8 - revealedMove.from.row}
            {' → '}
            {String.fromCharCode(97 + revealedMove.to.col)}{8 - revealedMove.to.row}
          </Text>
        )}

        {/* Player Info (Bottom) */}
        <View style={[styles.bottomSection, compactLayout && styles.compactBottomSection]}>
          <PlayerInfoBar
            username={isLocalGame ? 'Người chơi Trắng' : profile?.username || 'Người chơi'}
            avatarUrl={profile?.avatarUrl}
            level={profile?.level ?? 1}
            rating={profile?.rating ?? 1000}
            hp={playerColor === 'white' ? whiteHP : blackHP}
            time={playerColor === 'white' ? timer.whiteTime : timer.blackTime}
            isCurrentTurn={isLocalGame ? currentTurn === 'white' : isPlayerTurn}
            isOpponent={false}
          />
        </View>

        {/* Check Notification Banner */}
        {inCheck && status === 'playing' && (
          <View style={styles.checkBanner}>
            <Text style={styles.checkText}>CHIẾU TƯỚNG!</Text>
          </View>
        )}

        {/* Cards & Actions */}
        {!isLocalGame && <View style={[styles.cardsSection, compactLayout && styles.compactCardsSection]}>
          {!!cardError && <Text style={styles.cardError}>{cardError}</Text>}
          <CardHand
            cards={playerCards}
            selectedCard={selectedCard}
            onSelectCard={selectCard}
            onUseCard={useCard}
            isPlayerTurn={isPlayerTurn}
            targetingCardId={targetingCard?.instanceId ?? targetingCard?.card.id}
          />
        </View>}
        
        {/* Action bar */}
        <View style={styles.actionBar}>
          <Pressable
            accessibilityRole="button"
            disabled={status !== 'playing'}
            onPress={handleAgreeDraw}
            style={[styles.actionButton, styles.drawButton, status !== 'playing' && styles.disabledButton]}
          >
            <AppIcon name="draw" size={17} color={COLORS.accent} />
            <Text style={styles.actionText}>Hòa</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={status !== 'playing'}
            onPress={handleResign}
            style={[styles.actionButton, styles.resignButton, status !== 'playing' && styles.disabledButton]}
          >
            <AppIcon name="resign" size={17} color={COLORS.danger} />
            <Text style={styles.actionText}>Đầu hàng</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setBoardFlipped(value => !value)}
            style={[styles.actionButton, styles.boardButton]}
          >
            <AppIcon name="rotate" size={17} color={COLORS.primary} />
            <Text style={styles.actionText}>Xoay bàn</Text>
          </Pressable>
        </View>
      </View>

      {pendingAction && (
        <View style={styles.confirmOverlay} accessibilityViewIsModal>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>
              {pendingAction === 'draw' ? 'Đề nghị hòa' : 'Đầu hàng'}
            </Text>
            <Text style={styles.confirmMessage}>
              {pendingAction === 'draw'
                ? 'Kết thúc ván này với kết quả hòa?'
                : 'Bạn có chắc chắn muốn đầu hàng ván này?'}
            </Text>
            <View style={styles.confirmButtons}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setPendingAction(null)}
                style={[styles.confirmButton, styles.cancelConfirmButton]}
              >
                <Text style={styles.confirmButtonText}>Tiếp tục chơi</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={confirmPendingAction}
                style={[styles.confirmButton, pendingAction === 'resign' && styles.resignConfirmButton]}
              >
                <Text style={styles.confirmButtonText}>
                  {pendingAction === 'draw' ? 'Đồng ý hòa' : 'Đầu hàng'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* Game Over Modal */}
      <GameOverModal
        visible={showGameOverModal}
        winner={gameResult?.winner || null}
        reason={gameResult?.reason || ''}
        playerColor={playerColor}
        goldEarned={gameResult?.winner === playerColor ? botInfo?.reward.gold || 0 : 0}
        xpEarned={gameResult?.winner === playerColor ? botInfo?.reward.experience || 0 : 0}
        ratingChange={0}
        matchId={gameId || undefined}
        localTwoPlayer={isLocalGame}
        onPlayAgain={handlePlayAgain}
        onGoHome={handleGoHome}
      />
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ReturnType<typeof useAppTheme>["legacyColors"]) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bgDark,
  },
  background: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.bgDark,
  },
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  headerButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#1C2027',
  },
  headerButtonText: {
    color: COLORS.textPrimary,
    fontSize: 23,
    fontWeight: '700',
  },
  headerTitle: {
    flex: 1,
    minWidth: 0,
  },
  screenTitle: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
  },
  screenSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  modeBar: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 10,
    paddingHorizontal: SPACING.md,
    backgroundColor: '#1C2027',
  },
  modeText: {
    color: COLORS.accentLight,
    fontSize: 11,
    fontWeight: '800',
  },
  modeDetail: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '700',
  },
  topSection: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
  },
  compactContainer: {
    paddingHorizontal: SPACING.sm,
    paddingTop: SPACING.xs,
  },
  compactSection: {
    paddingHorizontal: SPACING.sm,
    paddingTop: SPACING.xs,
  },
  compactBottomSection: {
    paddingHorizontal: SPACING.sm,
    paddingBottom: SPACING.xs,
  },
  compactCardsSection: {
    paddingBottom: 0,
  },
  boardSection: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 0,
  },
  turnBar: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    borderRadius: 10,
    backgroundColor: '#1C2027',
  },
  turnDot: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  playerTurnDot: {
    color: COLORS.accentLight,
  },
  turnText: {
    color: COLORS.accentLight,
    fontSize: 11,
    fontWeight: '800',
  },
  moveCount: {
    color: COLORS.textSecondary,
    fontSize: 9,
    fontWeight: '700',
  },
  bottomSection: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  cardsSection: {
    paddingBottom: SPACING.sm,
  },
  cardError: {
    color: COLORS.danger,
    fontSize: 11,
    textAlign: 'center',
    paddingHorizontal: SPACING.md,
  },
  revealedMove: {
    color: COLORS.gems,
    fontSize: 11,
    textAlign: 'center',
    paddingVertical: SPACING.xs,
  },
  actionBar: {
    flexDirection: 'row',
    gap: SPACING.sm,
    paddingBottom: SPACING.md,
    alignItems: 'center',
  },
  actionButton: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    borderRadius: 12,
    backgroundColor: '#1C2027',
  },
  drawButton: {
    borderWidth: 1,
    borderColor: '#267B89',
  },
  resignButton: {
    borderWidth: 1,
    borderColor: '#7D3E46',
  },
  boardButton: {
    borderWidth: 1,
    borderColor: '#3A3E47',
  },
  drawIcon: {
    color: '#61D8E5',
    fontSize: 17,
  },
  resignIcon: {
    color: '#FF8B92',
    fontSize: 16,
  },
  boardIcon: {
    color: COLORS.textSecondary,
    fontSize: 18,
  },
  actionText: {
    color: COLORS.textPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.45,
  },
  confirmOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    elevation: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 380,
    padding: SPACING.lg,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    backgroundColor: COLORS.bgCard,
    gap: SPACING.md,
  },
  confirmTitle: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  confirmMessage: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  confirmButtons: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  confirmButton: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
    borderRadius: 12,
    backgroundColor: COLORS.primaryDark,
  },
  cancelConfirmButton: {
    backgroundColor: '#292D36',
  },
  resignConfirmButton: {
    backgroundColor: '#8B3340',
  },
  confirmButtonText: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  checkBanner: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    transform: [{ translateY: -20 }],
  },
  checkText: {
    backgroundColor: 'rgba(239, 68, 68, 0.9)',
    color: '#FFF',
    fontSize: 24,
    fontWeight: 'bold',
    paddingVertical: 8,
    paddingHorizontal: 24,
    borderRadius: 8,
    overflow: 'hidden',
    letterSpacing: 2,
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
});
