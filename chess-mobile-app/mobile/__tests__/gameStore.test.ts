import { getLocalMoveRules, useGameStore } from '../src/store/gameStore';
import { ALL_CARDS } from '../src/constants/cards';
import { SKILL_CARD_BY_ID } from '../src/constants/skillCards';

test('ending a local game as a draw opens the game-over result', () => {
  useGameStore.getState().initGame('pve', 'white');

  useGameStore.getState().agreeDraw();

  const game = useGameStore.getState();
  expect(game.status).toBe('finished');
  expect(game.gameResult).toEqual({ winner: 'draw', reason: 'Hòa theo thỏa thuận' });
  expect(game.showGameOverModal).toBe(true);
});

test('cannot agree to a draw before a game starts', () => {
  useGameStore.getState().resetGame();

  useGameStore.getState().agreeDraw();

  expect(useGameStore.getState().status).toBe('waiting');
});

test('activating Freeze enters target mode and locks the selected enemy piece', () => {
  const store = useGameStore;
  store.getState().initGame('pve', 'white');
  const card = {
    card: SKILL_CARD_BY_ID.skill_freeze,
    instanceId: 'freeze-test',
    isUsable: true,
    cooldownRemaining: 0,
    usesRemaining: 1,
  };
  store.setState({ playerCards: [card] });

  store.getState().useCard(card);
  expect(store.getState().targetingCard?.card.effectType).toBe('freeze');

  store.getState().selectCardTarget({ row: 1, col: 4 });

  const game = store.getState();
  expect(game.targetingCard).toBeNull();
  expect(game.playerCards[0].usesRemaining).toBe(0);
  expect(getLocalMoveRules(game.activeEffects).frozenSquares).toContain('e7');
});

test('owned healing card changes player HP and is consumed for the game', () => {
  const store = useGameStore;
  store.getState().initGame('pve', 'white');
  const card = {
    card: { ...ALL_CARDS.find(item => item.effectType === 'heal')!, id: 'server-heal' },
    instanceId: 'heal-test',
    isUsable: true,
    cooldownRemaining: 0,
    usesRemaining: 1,
  };
  store.setState({
    whiteHP: { current: 20, max: 40, shield: 0 },
    playerCards: [card],
  });

  store.getState().useCard(card);

  expect(store.getState().whiteHP.current).toBe(30);
  expect(store.getState().playerCards[0].usesRemaining).toBe(0);
});

test('owned poison card damages the opponent on their next move', () => {
  const store = useGameStore;
  store.getState().initGame('pve', 'white');
  const card = {
    card: { ...ALL_CARDS.find(item => item.effectType === 'poison')!, id: 'server-poison' },
    instanceId: 'poison-test',
    isUsable: true,
    cooldownRemaining: 0,
    usesRemaining: 1,
  };
  store.setState({ playerCards: [card] });

  store.getState().useCard(card);
  store.getState().selectCardTarget({ row: 1, col: 4 });
  store.getState().makeMove({ row: 6, col: 4 }, { row: 4, col: 4 });
  const blackHpBeforePoisonMove = store.getState().blackHP.current;
  store.getState().makeMove({ row: 1, col: 4 }, { row: 3, col: 4 });

  expect(store.getState().blackHP.current).toBe(blackHpBeforePoisonMove - 2);
});
