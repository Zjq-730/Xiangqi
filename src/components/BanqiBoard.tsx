import React from 'react';
import {
  BANQI_COLS,
  BANQI_ROWS,
  type BanqiAction,
  type BanqiBoard as BanqiBoardType,
} from '../engine/banqi';
import { PIECE_LABELS, type Pos, type Side } from '../engine/types';

interface BanqiBoardProps {
  board: BanqiBoardType;
  selectedPos: Pos | null;
  legalMoves: BanqiAction[];
  lastAction: BanqiAction | null;
  interactiveSide: Side | null;
  canInteract: boolean;
  onSquareClick: (r: number, c: number) => void;
}

export const BanqiBoard: React.FC<BanqiBoardProps> = ({
  board,
  selectedPos,
  legalMoves,
  lastAction,
  interactiveSide,
  canInteract,
  onSquareClick,
}) => {
  const legalMap = new Map<string, BanqiAction>();
  for (const m of legalMoves) {
    if (m.kind === 'move') {
      legalMap.set(`${m.to.r},${m.to.c}`, m);
    }
  }

  return (
    <div className="board-stage">
      <div className="wood-frame banqi-frame">
        <div className="banqi-surface">
          <div className="banqi-grid">
            {Array.from({ length: BANQI_ROWS }, (_, r) =>
              Array.from({ length: BANQI_COLS }, (_, c) => {
                const piece = board[r][c];
                const isSelected = selectedPos?.r === r && selectedPos?.c === c;
                const legal = legalMap.get(`${r},${c}`);
                const isLastFrom =
                  lastAction?.kind === 'move' &&
                  lastAction.from.r === r &&
                  lastAction.from.c === c;
                const isLastTo =
                  (lastAction?.kind === 'move' &&
                    lastAction.to.r === r &&
                    lastAction.to.c === c) ||
                  (lastAction?.kind === 'flip' &&
                    lastAction.pos.r === r &&
                    lastAction.pos.c === c);

                const isPlayable =
                  canInteract &&
                  Boolean(
                    piece &&
                      (!piece.revealed ||
                        (interactiveSide !== null && piece.side === interactiveSide))
                  );

                return (
                  <div
                    key={`${r}-${c}`}
                    className="banqi-cell"
                    onClick={() => onSquareClick(r, c)}
                  >
                    {isLastFrom && <div className="last-move-marker from" />}
                    {isLastTo && <div className="last-move-marker" />}

                    {piece && (
                      <div
                        className={[
                          'piece',
                          'banqi-piece',
                          piece.revealed ? piece.side : 'banqi-hidden',
                          isPlayable ? 'playable' : '',
                          isSelected ? 'selected' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {piece.revealed ? PIECE_LABELS[piece.side][piece.type] : '暗'}
                      </div>
                    )}

                    {legal && !piece && <div className="legal-dot" />}
                    {legal && piece && <div className="legal-capture-ring" />}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
