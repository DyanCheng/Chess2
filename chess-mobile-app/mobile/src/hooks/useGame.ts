// ============================================================
// useGame Hook - Game lifecycle management
// ============================================================

import { useCallback, useEffect, useRef } from 'react';
import { getLocalMoveRules, useGameStore } from '../store/gameStore';
import { usePlayerStore } from '../store/playerStore';
import { useCardStore } from '../store/cardStore';
import { GameMode, BotDifficulty } from '../types/game';
import { localBotMoves } from '../services/game/localChess';
import { useHistoryStore } from '../store/historyStore';
import { formatTime } from '../utils/formatCurrency';

const rewardedGames = new Set<string>();
import { BOT_LEVELS, PVP_REWARDS } from '../constants/game';

export function useGame() {
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const {
    gameId, mode, status, board, currentTurn, playerColor,
    moveHistory, selectedSquare, validMoves, lastMove, inCheck,
    timer, whiteHP, blackHP, playerCards, drawPile, discardPile, activeEffects, previousBoard, cardUsedThisTurn,
    selectedCard, targetingCard, showGameOverModal, gameResult,
    initGame, selectSquare, makeMove, selectCard, useCard,
    selectCardTarget,
    updateTimer, agreeDraw, resignGame, resetGame,
  } = useGameStore();

  const { addGold, addExperience, addGems, recordWin, recordLoss, recordDraw } = usePlayerStore();
  const { getHandCards } = useCardStore();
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
    } else if (type === 'back_to_future') usable = !!previousBoard && moveHistory.length > 0;
    else if (type === 'greed') usable = drawPile.length > 0 || discardPile.length > 0;
    else if (type === 'arsenal_plus') {
      usable = playerCards.some(card => card.card.effectType === 'arsenal' && card.usesRemaining > 0);
    } else if (type === 'portal') {
      usable = ownPieces.filter(piece => piece && piece.type !== 'king').length > 1;
    } else if (type === 'freeze' || type === 'high_risk' || type === 'mosquito') {
      usable = enemyPieces.length > 0;
    } else if (type === 'fortune') usable = emptySquares && (ownColor === 'white' ? whiteHP.current : blackHP.current) > 1;
    else if (type === 'tele') usable = emptySquares && ownPieces.length > 0;
    else if (type === 'pawn_step') usable = ownPieces.some(piece => piece?.type === 'pawn');
    else if (type === 'arsenal' || type === 'transformer') {
      usable = ownPieces.some(piece => piece?.type !== 'king');
    }
    return { ...item, isUsable: usable };
  });
  const dealStartingHand = useCallback(() => {
    const deck = getHandCards();
    const unavailableInLocalBot = new Set(['block', 'nope', 'copy']);
    const prepare = (card: (typeof deck)[number]) => ({
      ...card,
      isUsable: !unavailableInLocalBot.has(card.card.effectType),
    });
    useGameStore.setState({
      playerCards: deck.slice(0, 5).map(prepare),
      drawPile: deck.slice(5).map(prepare),
    });
  }, [getHandCards]);

  // Start a new PVP game
  const startPvPGame = useCallback(() => {
    initGame('pvp', 'white');
    // Set player cards
    dealStartingHand();
  }, [initGame, dealStartingHand]);

  // Start a local hot-seat game. Both players share one board and take turns on this device.
  const startLocalGame = useCallback(() => {
    initGame('local', 'white');
  }, [initGame]);

  // Start a new PVE (bot) game
  const startBotGame = useCallback((botLevel: BotDifficulty) => {
    initGame('pve', 'white');
    useGameStore.setState({ botId: botLevel.id });
    dealStartingHand();
  }, [initGame, dealStartingHand]);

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
          const randomMove = allMoves[Math.floor(Math.random() * allMoves.length)];
          useGameStore.getState().makeMove(randomMove.from, randomMove.to);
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
    timer, whiteHP, blackHP, playerCards: gameCards, activeEffects,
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
