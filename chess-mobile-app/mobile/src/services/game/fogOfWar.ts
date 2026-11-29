import { BoardPosition, BoardState } from '../../types/chess';
import { toAlgebraic } from '../../utils/chessUtils';

const isInsideBoard = (row: number, column: number) =>
  row >= 0 && row < 8 && column >= 0 && column < 8;

export function getFogMoveTargets(
  board: BoardState,
  visibleSquares: string[],
  from: BoardPosition,
  color: 'w' | 'b',
  castlingRights: string,
  enPassantTarget: string | null,
): BoardPosition[] {
  const visible = new Set(visibleSquares);
  const ownColor = color === 'w' ? 'white' : 'black';
  const piece = board[from.row]?.[from.col];
  if (!piece || piece.color !== ownColor) return [];

  const targets: BoardPosition[] = [];
  const addTarget = (row: number, column: number): boolean => {
    if (!isInsideBoard(row, column)) return false;
    const square = toAlgebraic({ row, col: column });
    if (!visible.has(square)) return false;
    const target = board[row]?.[column];
    if (target?.color === ownColor) return false;
    targets.push({ row, col: column });
    return !target;
  };

  if (piece.type === 'pawn') {
    const direction = color === 'w' ? -1 : 1;
    const startRow = color === 'w' ? 6 : 1;
    const nextRow = from.row + direction;
    if (isInsideBoard(nextRow, from.col) && visible.has(toAlgebraic({ row: nextRow, col: from.col }))
      && !board[nextRow]?.[from.col]) {
      addTarget(nextRow, from.col);
      const doubleRow = from.row + direction * 2;
      if (from.row === startRow && isInsideBoard(doubleRow, from.col)
        && visible.has(toAlgebraic({ row: doubleRow, col: from.col }))
        && !board[doubleRow]?.[from.col]) {
        addTarget(doubleRow, from.col);
      }
    }
    for (const columnOffset of [-1, 1]) {
      const row = from.row + direction;
      const column = from.col + columnOffset;
      if (!isInsideBoard(row, column) || !visible.has(toAlgebraic({ row, col: column }))) continue;
      const target = board[row]?.[column];
      if (target && target.color !== ownColor) addTarget(row, column);
      else if (toAlgebraic({ row, col: column }) === enPassantTarget) addTarget(row, column);
    }
    return targets;
  }

  if (piece.type === 'knight' || piece.type === 'king') {
    const offsets = piece.type === 'knight'
      ? [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]
      : [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
    for (const [rowOffset, columnOffset] of offsets) {
      addTarget(from.row + rowOffset, from.col + columnOffset);
    }

    if (piece.type === 'king') {
      const homeRow = color === 'w' ? 7 : 0;
      const kingSide = color === 'w' ? 'K' : 'k';
      const queenSide = color === 'w' ? 'Q' : 'q';
      const canCastle = (right: string, rookColumn: number, emptyColumns: number[], targetColumn: number) =>
        from.row === homeRow &&
        from.col === 4 &&
        castlingRights.includes(right) &&
        board[homeRow]?.[rookColumn]?.type === 'rook' &&
        board[homeRow]?.[rookColumn]?.color === ownColor &&
        emptyColumns.every(column =>
          !board[homeRow]?.[column] &&
          visible.has(toAlgebraic({ row: homeRow, col: column })),
        ) &&
        addTarget(homeRow, targetColumn);

      canCastle(kingSide, 7, [5, 6], 6);
      canCastle(queenSide, 0, [1, 2, 3], 2);
    }
    return targets;
  }

  const directions: number[][] = [];
  if (piece.type === 'bishop' || piece.type === 'queen') {
    directions.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  }
  if (piece.type === 'rook' || piece.type === 'queen') {
    directions.push([-1, 0], [1, 0], [0, -1], [0, 1]);
  }
  for (const [rowOffset, columnOffset] of directions) {
    let row = from.row + rowOffset;
    let column = from.col + columnOffset;
    while (addTarget(row, column)) {
      row += rowOffset;
      column += columnOffset;
    }
  }
  return targets;
}
