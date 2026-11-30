import { PIECE_LABELS, type PieceType, type Pos, type Side, oppositeSide } from './types';

export const BANQI_ROWS = 4;
export const BANQI_COLS = 8;

export interface BanqiPiece {
  side: Side;
  type: PieceType;
  revealed: boolean;
}

export type BanqiBoard = (BanqiPiece | null)[][];

export type BanqiAction =
  | { kind: 'flip'; pos: Pos }
  | { kind: 'move'; from: Pos; to: Pos; piece: BanqiPiece; captured: BanqiPiece | null };

export interface BanqiRecord {
  action: BanqiAction;
  actor: Side | null;
  label: string;
  boardAfter: BanqiBoard;
}

const RANK: Record<PieceType, number> = {
  K: 7,
  A: 6,
  E: 5,
  R: 4,
  H: 3,
  C: 2,
  P: 1,
};

const FULL_SIDE_POOL: PieceType[] = [
  'K', 'A', 'A', 'E', 'E', 'R', 'R', 'H', 'H', 'C', 'C', 'P', 'P', 'P', 'P', 'P',
];

function shuffle<T>(arr: T[]): T[] {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createInitialBanqiBoard(): BanqiBoard {
  const all: BanqiPiece[] = [];
  for (const t of FULL_SIDE_POOL) {
    all.push({ side: 'red', type: t, revealed: false });
    all.push({ side: 'black', type: t, revealed: false });
  }
  const mixed = shuffle(all);
  const board: BanqiBoard = [];
  let idx = 0;
  for (let r = 0; r < BANQI_ROWS; r++) {
    const row: (BanqiPiece | null)[] = [];
    for (let c = 0; c < BANQI_COLS; c++) {
      row.push(mixed[idx++]);
    }
    board.push(row);
  }
  return board;
}

export function cloneBanqiBoard(board: BanqiBoard): BanqiBoard {
  return board.map((row) => row.map((p) => (p ? { ...p } : null)));
}

function inBanqiBounds(r: number, c: number): boolean {
  return r >= 0 && r < BANQI_ROWS && c >= 0 && c < BANQI_COLS;
}

/** Standard Banqi capture hierarchy: K>A>E>R>H>C>P, P captures K, K cannot capture P */
export function canBanqiCapture(attacker: PieceType, defender: PieceType): boolean {
  if (attacker === 'C') return true; // Cannon captures via screen only (checked separately)
  if (attacker === 'P' && defender === 'K') return true;
  if (attacker === 'K' && defender === 'P') return false;
  return RANK[attacker] >= RANK[defender];
}

export function getBanqiMovesForSquare(board: BanqiBoard, r: number, c: number): BanqiAction[] {
  const p = board[r][c];
  if (!p || !p.revealed) return [];
  const moves: BanqiAction[] = [];

  // 1. Orthogonal 1-step moves (and non-cannon captures)
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const nr = r + dr;
    const nc = c + dc;
    if (!inBanqiBounds(nr, nc)) continue;
    const target = board[nr][nc];
    if (!target) {
      moves.push({ kind: 'move', from: { r, c }, to: { r: nr, c: nc }, piece: p, captured: null });
    } else if (
      p.type !== 'C' &&
      target.revealed &&
      target.side !== p.side &&
      canBanqiCapture(p.type, target.type)
    ) {
      moves.push({ kind: 'move', from: { r, c }, to: { r: nr, c: nc }, piece: p, captured: target });
    }
  }

  // 2. Cannon jump-capture over exactly 1 piece (revealed or hidden) to capture any revealed enemy piece
  if (p.type === 'C') {
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      let nr = r + dr;
      let nc = c + dc;
      let jumped = false;
      while (inBanqiBounds(nr, nc)) {
        const target = board[nr][nc];
        if (!jumped) {
          if (target) jumped = true;
        } else if (target) {
          if (target.revealed && target.side !== p.side) {
            moves.push({
              kind: 'move',
              from: { r, c },
              to: { r: nr, c: nc },
              piece: p,
              captured: target,
            });
          }
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  }

  return moves;
}

export function getAllBanqiActions(board: BanqiBoard, side: Side): BanqiAction[] {
  const actions: BanqiAction[] = [];
  for (let r = 0; r < BANQI_ROWS; r++) {
    for (let c = 0; c < BANQI_COLS; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (!p.revealed) {
        actions.push({ kind: 'flip', pos: { r, c } });
      } else if (p.side === side) {
        actions.push(...getBanqiMovesForSquare(board, r, c));
      }
    }
  }
  return actions;
}

export function applyBanqiAction(board: BanqiBoard, action: BanqiAction): BanqiBoard {
  const next = cloneBanqiBoard(board);
  if (action.kind === 'flip') {
    const target = next[action.pos.r][action.pos.c];
    if (target) target.revealed = true;
    return next;
  }
  const moving = next[action.from.r][action.from.c];
  next[action.from.r][action.from.c] = null;
  next[action.to.r][action.to.c] = moving;
  return next;
}

export function countBanqiRemaining(board: BanqiBoard): { red: number; black: number; hidden: number } {
  let red = 0;
  let black = 0;
  let hidden = 0;
  for (let r = 0; r < BANQI_ROWS; r++) {
    for (let c = 0; c < BANQI_COLS; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (p.side === 'red') red++;
      else black++;
      if (!p.revealed) hidden++;
    }
  }
  return { red, black, hidden };
}

export function describeBanqiAction(boardBefore: BanqiBoard, action: BanqiAction): string {
  if (action.kind === 'flip') {
    const p = boardBefore[action.pos.r][action.pos.c];
    if (!p) return '翻开暗子';
    const sideName = p.side === 'red' ? '红' : '黑';
    return `翻出${sideName}方「${PIECE_LABELS[p.side][p.type]}」`;
  }
  const sideName = action.piece.side === 'red' ? '红方' : '黑方';
  const mover = PIECE_LABELS[action.piece.side][action.piece.type];
  if (action.captured) {
    const cap = PIECE_LABELS[action.captured.side][action.captured.type];
    return `${sideName}「${mover}」吃掉「${cap}」！`;
  }
  return `${sideName}移动「${mover}」`;
}

const AI_VALUE: Record<PieceType, number> = {
  K: 900,
  A: 650,
  E: 480,
  R: 380,
  H: 280,
  C: 520, // Cannon is super dangerous in Banqi!
  P: 190, // Pawn can kill the King!
};

function isSquareThreatenedInBanqi(board: BanqiBoard, r: number, c: number, defenderSide: Side): boolean {
  const opp = oppositeSide(defenderSide);
  for (let rr = 0; rr < BANQI_ROWS; rr++) {
    for (let cc = 0; cc < BANQI_COLS; cc++) {
      const p = board[rr][cc];
      if (!p || !p.revealed || p.side !== opp) continue;
      const moves = getBanqiMovesForSquare(board, rr, cc);
      if (moves.some((m) => m.kind === 'move' && m.to.r === r && m.to.c === c)) {
        return true;
      }
    }
  }
  return false;
}

/** Fair Banqi AI: never peeks at hidden tiles! */
export function chooseBanqiAiAction(board: BanqiBoard, aiSide: Side): BanqiAction | null {
  const actions = getAllBanqiActions(board, aiSide);
  if (actions.length === 0) return null;

  let bestAction = actions[0];
  let bestScore = -Infinity;

  for (const act of actions) {
    let score = (Math.random() - 0.5) * 30;
    if (act.kind === 'move') {
      const wasThreatened = isSquareThreatenedInBanqi(board, act.from.r, act.from.c, aiSide);
      const nextB = applyBanqiAction(board, act);
      const willBeThreatened = isSquareThreatenedInBanqi(nextB, act.to.r, act.to.c, aiSide);

      if (act.captured) {
        score += AI_VALUE[act.captured.type] * 1.3;
      }
      if (wasThreatened && !willBeThreatened) {
        score += AI_VALUE[act.piece.type] * 0.95;
      }
      if (willBeThreatened) {
        score -= AI_VALUE[act.piece.type] * 0.85;
      }
      if (!act.captured && !wasThreatened) {
        // Gentle bonus for chasing weaker adjacent/nearby enemy pieces
        score += 20;
      }
    } else {
      // Flipping an unknown piece is generally good when no strong capture/escape exists
      score += 210;
    }

    if (score > bestScore) {
      bestScore = score;
      bestAction = act;
    }
  }

  return bestAction;
}
