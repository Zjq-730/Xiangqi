import React from 'react';
import { HelpCircle, RotateCcw, Sparkles, Swords } from 'lucide-react';
import type { JieqiRecord } from '../engine/jieqi';
import { PIECE_LABELS, type PieceType, type Side } from '../engine/types';
import { type PlayVariant, PlaySubNav } from './PlaySubNav';

interface JieqiPanelProps {
  activeVariant: PlayVariant;
  onSelectVariant: (v: PlayVariant) => void;
  jieqiMode: 'ai' | 'pvp';
  onChangeJieqiMode: (mode: 'ai' | 'pvp') => void;
  turn: Side;
  aiThinking: boolean;
  winner: Side | null;
  inCheck: boolean;
  history: JieqiRecord[];
  lastEventText: string | null;
  redCaptured: PieceType[];
  blackCaptured: PieceType[];
  onUndo: () => void;
  onNewGame: () => void;
}

export const JieqiPanel: React.FC<JieqiPanelProps> = ({
  activeVariant,
  onSelectVariant,
  jieqiMode,
  onChangeJieqiMode,
  turn,
  aiThinking,
  winner,
  inCheck,
  history,
  lastEventText,
  redCaptured,
  blackCaptured,
  onUndo,
  onNewGame,
}) => {
  const statusText = winner
    ? winner === 'red'
      ? '红方获胜'
      : '黑方获胜'
    : turn === 'red'
      ? '红方行棋'
      : '黑方行棋';

  return (
    <aside className="side-panel">
      <PlaySubNav activeVariant={activeVariant} onSelectVariant={onSelectVariant} />

      <div className="card">
        <div className="status-row">
          <div className="turn-badge">
            <span className={`turn-dot ${winner ?? turn}`} />
            <span>{statusText}</span>
          </div>

          <div className="status-row-right">
            {aiThinking && (
              <span className="ai-pill">
                <span className="thinking-dots" />
                思考中
              </span>
            )}
            {!aiThinking && !winner && inCheck && (
              <span
                className="ai-pill"
                style={{ color: '#e05252', borderColor: 'rgba(220,70,70,0.45)' }}
              >
                将军！
              </span>
            )}
          </div>
        </div>

        <div className="status-sub" style={{ alignItems: 'center' }}>
          <div className="segmented compact">
            <button
              type="button"
              className={jieqiMode === 'ai' ? 'active' : ''}
              onClick={() => onChangeJieqiMode('ai')}
            >
              人机
            </button>
            <button
              type="button"
              className={jieqiMode === 'pvp' ? 'active' : ''}
              onClick={() => onChangeJieqiMode('pvp')}
            >
              同屏双人
            </button>
          </div>
          <span>第 {Math.floor(history.length / 2) + 1} 回合</span>
        </div>

        {lastEventText && (
          <div className="jieqi-event-pill">
            <Sparkles size={13} />
            <span>{lastEventText}</span>
          </div>
        )}

        {winner && (
          <div className="gameover-inline-banner">
            <div className="gameover-inline-text">
              {winner === 'red' ? '红方' : '黑方'}在揭棋大战中获胜！（共弈 {history.length} 步）
            </div>
            <div className="gameover-inline-actions" style={{ gridTemplateColumns: '1fr' }}>
              <button type="button" className="wood-btn primary" onClick={onNewGame}>
                再来一盘揭棋
              </button>
            </div>
          </div>
        )}

        <div className="action-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <button
            type="button"
            className="wood-btn"
            onClick={onUndo}
            disabled={history.length === 0 || aiThinking}
          >
            <RotateCcw size={14} />
            悔棋
          </button>
          <button type="button" className="wood-btn primary" onClick={onNewGame}>
            <Swords size={14} />
            重新洗牌
          </button>
        </div>
      </div>

      {/* Captured & Revealed Pieces Card */}
      <div className="card jieqi-captured-card">
        <div className="academy-section-head" style={{ marginBottom: 8 }}>
          <span className="academy-section-title">已阵亡明子</span>
          <span className="academy-progress-pill">
            红失 {redCaptured.length} · 黑失 {blackCaptured.length}
          </span>
        </div>

        <div className="jieqi-cap-row">
          <span className="jieqi-cap-label red">红失</span>
          <div className="jieqi-cap-pieces">
            {redCaptured.length === 0 ? (
              <span className="jieqi-cap-empty">暂无</span>
            ) : (
              redCaptured.map((t, i) => (
                <span key={i} className="mini-piece red">
                  {PIECE_LABELS.red[t]}
                </span>
              ))
            )}
          </div>
        </div>

        <div className="jieqi-cap-row">
          <span className="jieqi-cap-label black">黑失</span>
          <div className="jieqi-cap-pieces">
            {blackCaptured.length === 0 ? (
              <span className="jieqi-cap-empty">暂无</span>
            ) : (
              blackCaptured.map((t, i) => (
                <span key={i} className="mini-piece black">
                  {PIECE_LABELS.black[t]}
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Compact Rules Card */}
      <div className="card jieqi-rules-card">
        <div className="jieqi-rules-head">
          <HelpCircle size={14} />
          <span>揭棋极简规则</span>
        </div>
        <ul className="jieqi-rules-list">
          <li>除双方<strong>帥/將</strong>明放外，红黑其余 <strong>30 颗子全盘混洗扣放</strong>。</li>
          <li><strong>暗子</strong>按所在初始位置的走法移动，落子瞬间翻开露真身（可能翻出对方卧底归对方！）。</li>
          <li>翻开后的<strong>仕/士、相/象</strong>可以出九宫、过楚河汉界参与进攻。</li>
        </ul>
      </div>
    </aside>
  );
};
