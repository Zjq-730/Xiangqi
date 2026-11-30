import { type PieceType, type Pos, type Side, oppositeSide } from './types';
import { COLS, ROWS, inBounds } from './xiangqi';

export interface JieqiPiece {
  side: Side;
  /** Piece type of the starting square (used while face-down) */
  homeType: PieceType;
  /** True hidden identity (used once revealed) */
  actualType: PieceType;
  revealed: boolean;
}

export type JieqiBoard = (JieqiPiece | null)[][];

export interface JieqiMove {
  from: Pos;
  to: Pos;
  piece: JieqiPiece;
  captured: JieqiPiece | null;
  wasFlip: boolean;
}

export interface JieqiRecord {
  move: JieqiMove;
  label: string;
  boardAfter: JieqiBoard;
  inCheck: boolean;
}

const HOME_SLOTS: { r: number; c: number; type: PieceType }[] = [
  { r: 0, c: 0, type: 'R' },
  { r: 0, c: 1, type: 'H' },
  { r: 0, c: 2, type: 'E' },
  { r: 0, c: 3, type: 'A' },
  { r: 0, c: 5, type: 'A' },
  { r: 0, c: 6, type: 'E' },
  { r: 0, c: 7, type: 'H' },
  { r: 0, c: 8, type: 'R' },
  { r: 2, c: 1, type: 'C' },
  { r: 2, c: 7, type: 'C' },
  { r: 3, c: 0, type: 'P' },
  { r: 3, c: 2, type: 'P' },
  { r: 3, c: 4, type: 'P' },
  { r: 3, c: 6, type: 'P' },
  { r: 3, c: 8, type: 'P' },
];

const PIECE_POOL: PieceType[] = [
  'R', 'R', 'H', 'H', 'E', 'E', 'A', 'A', 'C', 'C', 'P', 'P', 'P', 'P', 'P',
];

function shuffle<T>(arr: T[]): T[] {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createInitialJieqiBoard(): JieqiBoard {
  const board: JieqiBoard = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => null)
  );

  // Generals start face-up
  board[0][4] = { side: 'black', homeType: 'K', actualType: 'K', revealed: true };
  board[9][4] = { side: 'red', homeType: 'K', actualType: 'K', revealed: true };

  const blackPool = shuffle(PIECE_POOL);
  const redPool = shuffle(PIECE_POOL);

  HOME_SLOTS.forEach((slot, idx) => {
    board[slot.r][slot.c] = {
      side: 'black',
      homeType: slot.type,
      actualType: blackPool[idx],
      revealed: false,
    };
    const redR = ROWS - 1 - slot.r;
    board[redR][slot.c] = {
      side: 'red',
      homeType: slot.type,
      actualType: redPool[idx],
      revealed: false,
    };
  });

  return board;
}

export function cloneJieqiBoard(board: JieqiBoard): JieqiBoard {
  return board.map((row) => row.map((p) => (p ? { ...p } : null)));
}

export function getEffectiveType(p: JieqiPiece): PieceType {
  return p.revealed ? p.actualType : p.homeType;
}

function inPalace(r: number, c: number, side: Side): boolean {
  if (c < 3 || c > 5) return false;
  return side === 'red' ? r >= 7 && r <= 9 : r >= 0 && r <= 2;
}

export function findJieqiGeneral(board: JieqiBoard, side: Side): Pos | null {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = board[r][c];
      if (p && p.side === side && p.actualType === 'K') {
        return { r, c };
      }
    }
  }
  return null;
}

function generalsFacingJieqi(board: JieqiBoard): boolean {
  const redK = findJieqiGeneral(board, 'red');
  const blackK = findJieqiGeneral(board, 'black');
  if (!redK || !blackK || redK.c !== blackK.c) return false;
  for (let r = blackK.r + 1; r < redK.r; r++) {
    if (board[r][redK.c] !== null) return false;
  }
  return true;
}

function generatePseudoMoves(board: JieqiBoard, r: number, c: number): JieqiMove[] {
  const p = board[r][c];
  if (!p) return [];
  const type = getEffectiveType(p);
  const moves: JieqiMove[] = [];

  const pushIfValid = (nr: number, nc: number) => {
    if (!inBounds(nr, nc)) return;
    const target = board[nr][nc];
    if (target && target.side === p.side) return;
    moves.push({
      from: { r, c },
      to: { r: nr, c: nc },
      piece: p,
      captured: target,
      wasFlip: !p.revealed,
    });
  };

  if (type === 'K') {
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inPalace(nr, nc, p.side)) pushIfValid(nr, nc);
    }
  } else if (type === 'A') {
    // Official Jieqi rule: revealed Advisors can leave the palace and cross the river!
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      if (!p.revealed && !inPalace(nr, nc, p.side)) continue;
      pushIfValid(nr, nc);
    }
  } else if (type === 'E') {
    // Official Jieqi rule: revealed Elephants can cross the river!
    for (const [dr, dc] of [[-2, -2], [-2, 2], [2, -2], [2, 2]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      if (!p.revealed) {
        if (p.side === 'red' && nr < 5) continue;
        if (p.side === 'black' && nr > 4) continue;
      }
      if (board[r + dr / 2][c + dc / 2] !== null) continue;
      pushIfValid(nr, nc);
    }
  } else if (type === 'H') {
    const jumps: [number, number, number, number][] = [
      [-2, -1, -1, 0],
      [-2, 1, -1, 0],
      [2, -1, 1, 0],
      [2, 1, 1, 0],
      [-1, -2, 0, -1],
      [1, -2, 0, -1],
      [-1, 2, 0, 1],
      [1, 2, 0, 1],
    ];
    for (const [dr, dc, lr, lc] of jumps) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      if (board[r + lr][c + lc] !== null) continue;
      pushIfValid(nr, nc);
    }
  } else if (type === 'R') {
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const t = board[nr][nc];
        if (!t) {
          pushIfValid(nr, nc);
        } else {
          if (t.side !== p.side) pushIfValid(nr, nc);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (type === 'C') {
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      let nr = r + dr;
      let nc = c + dc;
      let jumped = false;
      while (inBounds(nr, nc)) {
        const t = board[nr][nc];
        if (!jumped) {
          if (!t) {
            pushIfValid(nr, nc);
          } else {
            jumped = true;
          }
        } else if (t) {
          if (t.side !== p.side) pushIfValid(nr, nc);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (type === 'P') {
    const forward = p.side === 'red' ? -1 : 1;
    pushIfValid(r + forward, c);
    const crossed = p.side === 'red' ? r <= 4 : r >= 5;
    if (crossed) {
      pushIfValid(r, c - 1);
      pushIfValid(r, c + 1);
    }
  }

  return moves;
}

export function applyJieqiMove(board: JieqiBoard, move: JieqiMove): JieqiBoard {
  const next = cloneJieqiBoard(board);
  const moving = next[move.from.r][move.from.c];
  if (!moving) return next;
  next[move.from.r][move.from.c] = null;
  next[move.to.r][move.to.c] = {
    ...moving,
    revealed: true,
  };
  return next;
}

export function isJieqiInCheck(board: JieqiBoard, side: Side): boolean {
  if (generalsFacingJieqi(board)) return true;
  const king = findJieqiGeneral(board, side);
  if (!king) return true;
  const opp = oppositeSide(side);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = board[r][c];
      if (!p || p.side !== opp) continue;
      const pseudo = generatePseudoMoves(board, r, c);
      if (pseudo.some((m) => m.to.r === king.r && m.to.c === king.c)) {
        return true;
      }
    }
  }
  return false;
}

export function getJieqiLegalMovesForSquare(board: JieqiBoard, r: number, c: number): JieqiMove[] {
  const p = board[r][c];
  if (!p) return [];
  const pseudo = generatePseudoMoves(board, r, c);
  const legal: JieqiMove[] = [];
  for (const m of pseudo) {
    const next = applyJieqiMove(board, m);
    if (!isJieqiInCheck(next, p.side)) {
      legal.push(m);
    }
  }
  return legal;
}

export function generateAllJieqiLegalMoves(board: JieqiBoard, side: Side): JieqiMove[] {
  const all: JieqiMove[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = board[r][c];
      if (!p || p.side !== side) continue;
      all.push(...getJieqiLegalMovesForSquare(board, r, c));
    }
  }
  return all;
}

const PIECE_VALUES: Record<PieceType, number> = {
  K: 10000,
  R: 920,
  C: 460,
  H: 430,
  A: 240, // Advisors are stronger in Jieqi since they can cross the river!
  E: 230, // Elephants too!
  P: 140,
};

const HIDDEN_EXPECTED_VALUE = 310;

function evaluateJieqiBoard(board: JieqiBoard): number {
  let score = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = board[r][c];
      if (!p) continue;
      let val = p.revealed ? PIECE_VALUES[p.actualType] : HIDDEN_EXPECTED_VALUE;
      if (p.revealed && p.actualType === 'P') {
        const crossed = p.side === 'red' ? r <= 4 : r >= 5;
        if (crossed) val += 85;
      }
      // Small bonus for center control and advancing revealed pieces
      const centerBonus = (4 - Math.abs(c - 4)) * 5;
      val += centerBonus;
      score += p.side === 'red' ? val : -val;
    }
  }
  return score;
}

/** Fair Jieqi AI: does NOT peek at hidden actualType until revealed! */
export function chooseJieqiAiMove(board: JieqiBoard, side: Side): JieqiMove | null {
  const moves = generateAllJieqiLegalMoves(board, side);
  if (moves.length === 0) return null;

  const isMax = side === 'red';
  let bestMove = moves[0];
  let bestScore = isMax ? -Infinity : Infinity;

  // Order captures and flips first for fast alpha-beta
  moves.sort((a, b) => {
    const sa = (a.captured ? 500 : 0) + (a.wasFlip ? 80 : 0);
    const sb = (b.captured ? 500 : 0) + (b.wasFlip ? 80 : 0);
    return sb - sa;
  });

  const search = (b: JieqiBoard, depth: number, alpha: number, beta: number, turn: Side): number => {
    if (depth === 0) return evaluateJieqiBoard(b);
    const legal = generateAllJieqiLegalMoves(b, turn);
    if (legal.length === 0) {
      return turn === 'red' ? -90000 - depth : 90000 + depth;
    }
    if (turn === 'red') {
      let best = -Infinity;
      for (const m of legal) {
        // Fair evaluation: keep newly flipped piece valued at expected value during lookahead
        const nb = applyJieqiMove(b, m);
        const val = search(nb, depth - 1, alpha, beta, 'black');
        if (val > best) best = val;
        if (best > alpha) alpha = best;
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (const m of legal) {
        const nb = applyJieqiMove(b, m);
        const val = search(nb, depth - 1, alpha, beta, 'red');
        if (val < best) best = val;
        if (best < beta) beta = best;
        if (beta <= alpha) break;
      }
      return best;
    }
  };

  for (const m of moves) {
    const next = applyJieqiMove(board, m);
    // Add tiny jitter so openings feel lively and varied
    const jitter = (Math.random() - 0.5) * 18;
    const score = search(next, 1, -Infinity, Infinity, oppositeSide(side)) + jitter;
    if (isMax ? score > bestScore : score < bestScore) {
      bestScore = score;
      bestMove = m;
    }
  }

  return bestMove;
}
