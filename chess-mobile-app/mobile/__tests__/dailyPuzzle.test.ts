import {
  getDailyPuzzleBoard,
  getDailyPuzzleLegalMoves,
  playDailyPuzzleMove,
} from '../src/services/game/dailyPuzzle';

const MATE_IN_ONE_FEN = '3qk3/5ppp/8/7Q/2B5/8/8/4K3 w - - 0 1';
const SKEWER_FEN = '3q4/8/3k4/8/8/8/8/R5K1 w - - 0 1';

test('builds a complete puzzle position with correctly colored pieces', () => {
  const board = getDailyPuzzleBoard(MATE_IN_ONE_FEN);

  expect(board).toHaveLength(8);
  expect(board.every(row => row.length === 8)).toBe(true);
  expect(board[0][3]).toMatchObject({ type: 'queen', color: 'black' });
  expect(board[0][4]).toMatchObject({ type: 'king', color: 'black' });
  expect(board[3][7]).toMatchObject({ type: 'queen', color: 'white' });
});

test('shows only legal moves and rejects illegal puzzle moves', () => {
  const legalMoves = getDailyPuzzleLegalMoves(MATE_IN_ONE_FEN, { row: 3, col: 7 });

  expect(legalMoves).toContainEqual({ row: 1, col: 5 });
  expect(playDailyPuzzleMove(MATE_IN_ONE_FEN, { row: 3, col: 7 }, { row: 0, col: 7 })).toBeNull();
});

test('plays a checkmate solution on the board', () => {
  const result = playDailyPuzzleMove(MATE_IN_ONE_FEN, { row: 3, col: 7 }, { row: 1, col: 5 });

  expect(result).toMatchObject({ uci: 'h5f7', isCheckmate: true });
});

test('allows valid tactical moves that win by a motif other than checkmate', () => {
  const result = playDailyPuzzleMove(SKEWER_FEN, { row: 7, col: 0 }, { row: 7, col: 3 });

  expect(result).toMatchObject({ uci: 'a1d1', isCheckmate: false });
});

test('includes the promotion piece in the recorded move', () => {
  const result = playDailyPuzzleMove(
    '8/1P6/k1K5/8/8/8/8/8 w - - 0 1',
    { row: 1, col: 1 },
    { row: 0, col: 1 },
  );

  expect(result?.uci).toBe('b7b8q');
});
