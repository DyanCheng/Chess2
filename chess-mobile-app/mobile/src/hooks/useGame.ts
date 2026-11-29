// ============================================================
// useGame Hook - Game lifecycle management
// ============================================================

import { Alert } from 'react-native';
import { useCallback, useEffect, useRef } from 'react';
import { getLocalMoveRules, useGameStore } from '../store/gameStore';
import { usePlayerStore } from '../store/playerStore';
import { useCardStore } from '../store/cardStore';
import { GameMode, BotDifficulty } from '../types/game';
import { localBotMoves } from '../services/game/localChess';
import { useHistoryStore } from '../store/historyStore';
import { formatTime } from '../utils/formatCurrency';
import { apiService } from '../services/api/apiService';
import { useAuthStore } from '../store/authStore';
import { CardInHand } from '../types/card';

const rewardedGames = new Set<string>();
import { BOT_LEVELS, PVP_REWARDS } from '../constants/game';

export function useGame() {
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingCardUses = useRef(new Set<string>());

  const {
    gameId, mode, status, board, currentTurn, playerColor,
    moveHistory, selectedSquare, validMoves, lastMove, inCheck,
    timer, whiteHP, blackHP, playerCards, drawPile, discardPile, activeEffects, previousBoard, cardUsedThisTurn,
    cardError, revealedMove,
    selectedCard, targetingCard, showGameOverModal, gameResult,
    initGame, selectSquare: selectSquareAction, makeMove, selectCard, useCard: activateCardAction,
    selectCardTarget: selectCardTargetAction,
    updateTimer, agreeDraw, resignGame, resetGame,
  } = useGameStore();

  const { addGold, addExperience, addGems, recordWin, recordLoss, recordDraw } = usePlayerStore();
  const { getHandCards, setServerInventory } = useCardStore();
  const gameCards = playerCards.map(item => {
    if (!item.isUsable || item.usesRemaining <= 0 || cardUsedThisTurn) {
      return { ...item, isUsable: false };
    }
    const type = item.card.effectType;
    const ownColor = playerColor;
    const ownPieces = board.flat().filter(piece => piece?.color === ownColor);
    const enemyPieces = board.flat().filter(piece => piece?.color !== ownColor && piece);
    const emptySquares = board.flat().some(piece => !piece);
    let usable = true;
    if (type === 'start') usable = moveHistory.length === 0 && ownColor === 'white';
    else if (type === 'matrix') {
      usable = Array.from({ length: 8 }, (_, index) => board[7 - index][index])
        .filter(Boolean).length >= 5;
    } else if (type === 'bring_back') {
      usable = moveHistory.some(move => move.captured?.color === ownColor) && emptySquares;
    } else if (type === 'resurrect') {
      usable = moveHistory.some(move =>
        move.captured?.color === ownColor && move.captured.type !== 'queen',
      ) && emptySquares;
    } else if (type === 'back_to_future') usable = !!previousBoard && moveHistory.length > 0;
    else if (type === 'greed') usable = drawPile.length > 0 || discardPile.length > 0;
    else if (type === 'arsenal_plus') {
      usable = playerCards.some(card => card.card.effectType === 'arsenal' && card.usesRemaining > 0);
    } else if (type === 'portal') {
      usable = ownPieces.filter(piece => piece && piece.type !== 'king').length > 1;
    } else if (type === 'swap') {
      usable = ownPieces.filter(piece => piece && piece.type !== 'king').length > 1;
    } else if (type === 'freeze' || type === 'high_risk' || type === 'mosquito') {
      usable = enemyPieces.length > 0;
    } else if (type === 'poison') {
      usable = enemyPieces.length > 0;
    } else if (type === 'fortune') usable = emptySquares && (ownColor === 'white' ? whiteHP.current : blackHP.current) > 1;
    else if (type === 'heal') {
      const hp = ownColor === 'white' ? whiteHP : blackHP;
      usable = hp.current < hp.max;
    }
    else if (type === 'tele') usable = emptySquares && ownPieces.length > 0;
    else if (type === 'teleport') {
      usable = emptySquares && ownPieces.some(piece => piece && piece.type !== 'king');
    }
    else if (type === 'reveal') {
      usable = localBotMoves(playerColor === 'white' ? 'black' : 'white', getLocalMoveRules(activeEffects)).length > 0;
    }
    else if (type === 'pawn_step') usable = ownPieces.some(piece => piece?.type === 'pawn');
    else if (type === 'arsenal' || type === 'transformer') {
      usable = ownPieces.some(piece => piece?.type !== 'king');
    }
    return { ...item, isUsable: usable };
  });
  const dealStartingHand = useCallback(() => {
    const deck = getHandCards();
    useGameStore.setState({
      playerCards: deck.slice(0, 5),
      drawPile: deck.slice(5),
    });
  }, [getHandCards]);

  const loadOwnedCards = useCallback(async () => {
    await useCardStore.persist.rehydrate();
    const auth = useAuthStore.getState();
    if (!auth.isAuthenticated || !auth.userId) {
      useCardStore.getState().setOwnedCards([]);
      return;
    }

    const response = await apiService.getAllCards();
    if (!response.data) {
      throw new Error(response.error || 'Không thể đồng bộ kho thẻ.');
    }
    setServerInventory(response.data.cards);
  }, [setServerInventory]);

  const refreshGameInventory = useCallback(async () => {
    try {
      await loadOwnedCards();
    } catch (reason) {
      useCardStore.getState().setOwnedCards([]);
      Alert.alert(
        'Không tải được kho thẻ',
        reason instanceof Error ? reason.message : 'Ván đấu sẽ bắt đầu mà không có thẻ.',
      );
    }
  }, [loadOwnedCards]);

  // Start a new PVP game
  const startPvPGame = useCallback(async () => {
    await refreshGameInventory();
    initGame('pvp', 'white');
    dealStartingHand();
  }, [initGame, dealStartingHand, refreshGameInventory]);

  // Local hot-seat mode does not require authentication or server inventory.
  const startLocalGame = useCallback(() => {
    initGame('local', 'white');
  }, [initGame]);

  // Start a new PVE (bot) game
  const startBotGame = useCallback(async (botLevel: BotDifficulty) => {
    await refreshGameInventory();
    initGame('pve', 'white');
    useGameStore.setState({ botId: botLevel.id });
    dealStartingHand();
  }, [initGame, dealStartingHand, refreshGameInventory]);

  const consumeCard = useCallback(async (card: CardInHand) => {
    const state = useGameStore.getState();
    const serverId = card.card.serverId ?? card.card.id;
    if (!state.gameId) {
      throw new Error('Không xác định được ván đấu để ghi nhận việc dùng thẻ.');
    }

    const idempotencyKey = `match-${state.gameId}-${card.instanceId ?? card.card.id}`;
    if (pendingCardUses.current.has(idempotencyKey)) {
      throw new Error('Thẻ đang được máy chủ xác nhận.');
    }
    pendingCardUses.current.add(idempotencyKey);
    try {
      const response = await apiService.consumeCard(serverId, idempotencyKey);
      if (!response.data) {
        throw new Error(response.error || 'Máy chủ chưa xác nhận việc sử dụng thẻ.');
      }

      useCardStore.getState().syncServerCard({
        ...card.card,
        id: serverId,
        value: card.card.value ?? 0,
        quantity: response.data.quantity,
      });
    } finally {
      pendingCardUses.current.delete(idempotencyKey);
    }
  }, []);

  const useCard = useCallback(async (card: CardInHand) => {
    const state = useGameStore.getState();
    if (
      state.status !== 'playing' ||
      state.targetingCard ||
      state.cardUsedThisTurn ||
      card.usesRemaining <= 0 ||
      !card.isUsable ||
      state.currentTurn !== state.playerColor
    ) return;

    const targeted = new Set(['freeze', 'resurrect', 'swap', 'poison', 'teleport']);
    useGameStore.setState({ cardError: null });
    if (targeted.has(card.card.effectType)) {
      activateCardAction(card);
      return;
    }

    try {
      await consumeCard(card);
      useGameStore.getState().useCard(card);
    } catch (reason) {
      useGameStore.setState({
        cardError: reason instanceof Error ? reason.message : 'Không thể sử dụng thẻ.',
      });
    }
  }, [activateCardAction, consumeCard]);

  const selectCardTarget = useCallback(async (position: Parameters<typeof selectCardTargetAction>[0]) => {
    const state = useGameStore.getState();
    const card = state.targetingCard;
    const validTarget = state.validMoves.some(move =>
      move.row === position.row && move.col === position.col,
    );
    if (!card || !validTarget) {
      selectCardTargetAction(position);
      return;
    }

    const multiStep = new Set(['swap', 'teleport', 'portal', 'start']);
    if (multiStep.has(card.card.effectType) && !state.targetingFrom) {
      selectCardTargetAction(position);
      return;
    }

    useGameStore.setState({ cardError: null });
    try {
      await consumeCard(card);
      useGameStore.getState().selectCardTarget(position);
    } catch (reason) {
      useGameStore.setState({
        cardError: reason instanceof Error ? reason.message : 'Không thể sử dụng thẻ.',
      });
    }
  }, [consumeCard, selectCardTargetAction]);

  const selectSquare = useCallback((position: Parameters<typeof selectSquareAction>[0]) => {
    if (useGameStore.getState().targetingCard) {
      void selectCardTarget(position);
      return;
    }
    selectSquareAction(position);
  }, [selectCardTarget, selectSquareAction]);

  // Timer effect
  useEffect(() => {
    if (status === 'playing') {
      timerRef.current = setInterval(() => {
        updateTimer();
      }, 1000);
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [status, updateTimer]);

  // Handle game over rewards
  useEffect(() => {
    if (status === 'finished' && gameResult && gameId && !rewardedGames.has(gameId)) {
      rewardedGames.add(gameId);
      const bot = BOT_LEVELS.find(level => level.id === useGameStore.getState().botId);
      useHistoryStore.getState().recordGame({
        id: gameId,
        date: new Date().toISOString(),
        opponent: mode === 'pve' ? bot?.name || 'Bot' : 'Người chơi',
        result: gameResult.winner === 'draw' ? 'draw' : gameResult.winner === playerColor ? 'win' : 'loss',
        duration: formatTime(Math.max(0, 1200 + timer.increment * moveHistory.length - timer.whiteTime - timer.blackTime)),
      });
      if (mode === 'pve') {
        if (gameResult.winner === playerColor) {
          addGold(bot?.reward.gold || 0);
          addExperience(bot?.reward.experience || 0);
          addGems(bot?.reward.gems || 0);
          recordWin();
        } else if (gameResult.winner === 'draw') {
          recordDraw();
        } else {
          recordLoss();
        }
      } else if (mode === 'pvp') {
        if (gameResult.winner === playerColor) {
          addGold(PVP_REWARDS.win.gold);
          addExperience(PVP_REWARDS.win.experience);
          recordWin();
        } else if (gameResult.winner === 'draw') {
          addGold(PVP_REWARDS.draw.gold);
          addExperience(PVP_REWARDS.draw.experience);
          recordDraw();
        } else {
          addGold(PVP_REWARDS.loss.gold);
          addExperience(PVP_REWARDS.loss.experience);
          recordLoss();
        }
      }
    }
  }, [status, gameResult]);

  // Bot uses the same legal-move engine as the player.
  const makeBotMove = useCallback(() => {
    if (currentTurn !== playerColor && status === 'playing' && mode === 'pve') {
      const timeout = setTimeout(() => {
        const state = useGameStore.getState();
        if (state.status !== 'playing' || state.currentTurn === state.playerColor) return;
        const botColor = playerColor === 'white' ? 'black' : 'white';
        const allMoves = localBotMoves(botColor, getLocalMoveRules(state.activeEffects));
        if (allMoves.length > 0) {
          const revealed = state.revealedMove && allMoves.find(move =>
            move.from.row === state.revealedMove?.from.row &&
            move.from.col === state.revealedMove?.from.col &&
            move.to.row === state.revealedMove?.to.row &&
            move.to.col === state.revealedMove?.to.col,
          );
          const move = revealed ?? allMoves[Math.floor(Math.random() * allMoves.length)];
          useGameStore.getState().makeMove(move.from, move.to);
        }
      }, 700);
      return () => clearTimeout(timeout);
    }
  }, [currentTurn, playerColor, status, mode]);

  // Trigger bot move when it's bot's turn
  useEffect(() => {
    if (mode === 'pve' && currentTurn !== playerColor && status === 'playing') {
      return makeBotMove();
    }
  }, [currentTurn, mode, playerColor, status, makeBotMove]);

  return {
    // State
    gameId, mode, status, board, currentTurn, playerColor,
    moveHistory, selectedSquare, validMoves, lastMove, inCheck,
    timer, whiteHP, blackHP, playerCards: gameCards, activeEffects, cardError, revealedMove,
    selectedCard, targetingCard, showGameOverModal, gameResult,

    // Actions
    startPvPGame, startBotGame, startLocalGame, selectSquare, makeMove,
    selectCard, useCard, selectCardTarget, agreeDraw, resignGame, resetGame,

    // Computed
    isPlayerTurn: mode === 'local' || currentTurn === playerColor,
    isGameOver: status === 'finished',
    moveCount: moveHistory.length,
  };
}
