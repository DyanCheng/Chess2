import { getFogMoveTargets } from '../src/services/game/fogOfWar';
import { BoardPosition, BoardState } from '../src/types/chess';
import { toAlgebraic } from '../src/utils/chessUtils';

function createBoard(): BoardState {
  return Array.from({ length: 8 }, () => Array(8).fill(null)) as BoardState;
}

function squares(positions: BoardPosition[]): string[] {
  return positions.map(toAlgebraic);
}

test('fog movement targets stop at the edge of visible squares', () => {
  const board = createBoard();
  board[7][0] = { id: 'white-rook', type: 'rook', color: 'white' };

  const targets = getFogMoveTargets(
    board,
    ['a1', 'a2'],
    { row: 7, col: 0 },
    'w',
    '-',
    null,
  );

  expect(squares(targets)).toEqual(['a2']);
});

test('a visible enemy can be captured, but blocks sliding movement', () => {
  const board = createBoard();
  board[7][0] = { id: 'white-rook', type: 'rook', color: 'white' };
  board[5][0] = { id: 'black-pawn', type: 'pawn', color: 'black' };

  const targets = getFogMoveTargets(
    board,
    ['a1', 'a2', 'a3', 'a4'],
    { row: 7, col: 0 },
    'w',
    '-',
    null,
  );

  expect(squares(targets)).toEqual(['a2', 'a3']);
});
