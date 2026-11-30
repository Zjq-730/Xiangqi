import { type PieceType, type Pos, type Side, oppositeSide } from './types';
import { COLS, ROWS, inBounds } from './xiangqi';

export interface JieqiPiece {
  /** True color of this piece (revealed once flipped) */
  side: Side;
  /** Which half of the board this slot started on (determines who can move it while face-down) */
  homeSide: Side;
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

const SIDE_POOL: PieceType[] = [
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

/**
 * Full-board mixed Jieqi:
 * Generals start face-up; all 30 remaining pieces (15 Red + 15 Black) are
 * shuffled together across ALL 30 non-General slots on both halves!
 */
export function createInitialJieqiBoard(): JieqiBoard {
  const board: JieqiBoard = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => null)
  );

  // Generals start face-up
  board[0][4] = { side: 'black', homeSide: 'black', homeType: 'K', actualType: 'K', revealed: true };
  board[9][4] = { side: 'red', homeSide: 'red', homeType: 'K', actualType: 'K', revealed: true };

  // Mix all 30 Red + Black pieces together!
  const mixedPool: { side: Side; type: PieceType }[] = shuffle([
    ...SIDE_POOL.map((type) => ({ side: 'red' as Side, type })),
    ...SIDE_POOL.map((type) => ({ side: 'black' as Side, type })),
  ]);

  let idx = 0;
  for (const slot of HOME_SLOTS) {
    const bp = mixedPool[idx++];
    board[slot.r][slot.c] = {
      side: bp.side,
      homeSide: 'black',
      homeType: slot.type,
      actualType: bp.type,
      revealed: false,
    };
    const rp = mixedPool[idx++];
    const redR = ROWS - 1 - slot.r;
    board[redR][slot.c] = {
      side: rp.side,
      homeSide: 'red',
      homeType: slot.type,
      actualType: rp.type,
      revealed: false,
    };
  }

  return board;
}

export function cloneJieqiBoard(board: JieqiBoard): JieqiBoard {
  return board.map((row) => row.map((p) => (p ? { ...p } : null)));
}

export function getEffectiveType(p: JieqiPiece): PieceType {
  return p.revealed ? p.actualType : p.homeType;
}

/** Who controls this piece right now: homeSide while hidden, true side once revealed */
export function getControllerSide(p: JieqiPiece): Side {
  return p.revealed ? p.side : p.homeSide;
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
  const controller = getControllerSide(p);
  const moves: JieqiMove[] = [];

  const pushIfValid = (nr: number, nc: number) => {
    if (!inBounds(nr, nc)) return;
    const target = board[nr][nc];
    if (target && getControllerSide(target) === controller) return;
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
      if (inPalace(nr, nc, controller)) pushIfValid(nr, nc);
    }
  } else if (type === 'A') {
    // Revealed Advisors can leave palace and cross river
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      if (!p.revealed && !inPalace(nr, nc, controller)) continue;
      pushIfValid(nr, nc);
    }
  } else if (type === 'E') {
    // Revealed Elephants can cross river
    for (const [dr, dc] of [[-2, -2], [-2, 2], [2, -2], [2, 2]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      if (!p.revealed) {
        if (controller === 'red' && nr < 5) continue;
        if (controller === 'black' && nr > 4) continue;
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
          if (getControllerSide(t) !== controller) pushIfValid(nr, nc);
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
          if (getControllerSide(t) !== controller) pushIfValid(nr, nc);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (type === 'P') {
    const forward = controller === 'red' ? -1 : 1;
    pushIfValid(r + forward, c);
    const crossed = controller === 'red' ? r <= 4 : r >= 5;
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

/** Check if `side`'s General is attacked by any currently REVEALED opponent piece or flying general */
export function isJieqiInCheck(board: JieqiBoard, side: Side): boolean {
  if (generalsFacingJieqi(board)) return true;
  const king = findJieqiGeneral(board, side);
  if (!king) return true;
  const opp = oppositeSide(side);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = board[r][c];
      if (!p || !p.revealed || p.side !== opp) continue;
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
  const controller = getControllerSide(p);
  const pseudo = generatePseudoMoves(board, r, c);
  const legal: JieqiMove[] = [];
  for (const m of pseudo) {
    // Never peek at hidden piece's true identity during legality check;
    // simulate as unrevealed for hidden flips so check legality doesn't leak secret info
    const sim = cloneJieqiBoard(board);
    const moving = sim[m.from.r][m.from.c];
    if (!moving) continue;
    sim[m.from.r][m.from.c] = null;
    sim[m.to.r][m.to.c] = { ...moving };
    if (!isJieqiInCheck(sim, controller)) {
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
      if (!p || getControllerSide(p) !== side) continue;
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
  A: 240,
  E: 230,
  P: 140,
};

function evaluateJieqiBoard(board: JieqiBoard): number {
  let score = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = board[r][c];
      if (!p || !p.revealed) continue; // Fair: unrevealed pieces have 0 expected net bias since mixed!
      let val = PIECE_VALUES[p.actualType];
      if (p.actualType === 'P') {
        const crossed = p.side === 'red' ? r <= 4 : r >= 5;
        if (crossed) val += 85;
      }
      val += (4 - Math.abs(c - 4)) * 5;
      score += p.side === 'red' ? val : -val;
    }
  }
  return score;
}

/** Fair Mixed-Jieqi AI: never peeks at hidden pieces! */
export function chooseJieqiAiMove(board: JieqiBoard, side: Side): JieqiMove | null {
  const moves = generateAllJieqiLegalMoves(board, side);
  if (moves.length === 0) return null;

  const isMax = side === 'red';
  let bestMove = moves[0];
  let bestScore = isMax ? -Infinity : Infinity;

  for (const m of moves) {
    // Evaluate fairly without peeking at newly flipped piece's secret color/type
    const sim = cloneJieqiBoard(board);
    const moving = sim[m.from.r][m.from.c];
    if (!moving) continue;
    sim[m.from.r][m.from.c] = null;
    sim[m.to.r][m.to.c] = { ...moving };

    let score = evaluateJieqiBoard(sim);
    // Bonus for capturing revealed enemy pieces or flipping unknown pieces
    if (m.captured && m.captured.revealed) {
      const capBonus = PIECE_VALUES[m.captured.actualType] * 0.9;
      score += isMax ? capBonus : -capBonus;
    } else if (m.wasFlip) {
      score += isMax ? 45 : -45;
    }
    score += (Math.random() - 0.5) * 35;

    if (isMax ? score > bestScore : score < bestScore) {
      bestScore = score;
      bestMove = m;
    }
  }

  return bestMove;
}
