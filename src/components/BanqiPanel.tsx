import React from 'react';
import { HelpCircle, RotateCcw, Sparkles, Swords } from 'lucide-react';
import type { BanqiRecord } from '../engine/banqi';
import type { Side } from '../engine/types';
import { type PlayVariant, PlaySubNav } from './PlaySubNav';

interface BanqiPanelProps {
  activeVariant: PlayVariant;
  onSelectVariant: (v: PlayVariant) => void;
  banqiMode: 'ai' | 'pvp';
  onChangeBanqiMode: (m: 'ai' | 'pvp') => void;
  playerSide: Side | null;
  turn: Side | null;
  aiThinking: boolean;
  winner: Side | null;
  remaining: { red: number; black: number; hidden: number };
  history: BanqiRecord[];
  lastEventText: string | null;
  onUndo: () => void;
  onNewGame: () => void;
}

export const BanqiPanel: React.FC<BanqiPanelProps> = ({
  activeVariant,
  onSelectVariant,
  banqiMode,
  onChangeBanqiMode,
  playerSide,
  turn,
  aiThinking,
  winner,
  remaining,
  history,
  lastEventText,
  onUndo,
  onNewGame,
}) => {
  const statusText = winner
    ? winner === 'red'
      ? '红方获胜'
      : '黑方获胜'
    : turn === null
      ? '请先翻开一颗暗子'
      : turn === 'red'
        ? '红方回合'
        : '黑方回合';

  return (
    <aside className="side-panel">
      <PlaySubNav activeVariant={activeVariant} onSelectVariant={onSelectVariant} />

      <div className="card">
        <div className="status-row">
          <div className="turn-badge">
            {turn || winner ? <span className={`turn-dot ${winner ?? turn ?? 'red'}`} /> : null}
            <span>{statusText}</span>
          </div>

          <div className="status-row-right">
            {aiThinking && (
              <span className="ai-pill">
                <span className="thinking-dots" />
                思考中
              </span>
            )}
          </div>
        </div>

        <div className="status-sub" style={{ alignItems: 'center' }}>
          <div className="segmented compact">
            <button
              type="button"
              className={banqiMode === 'ai' ? 'active' : ''}
              onClick={() => onChangeBanqiMode('ai')}
            >
              人机
            </button>
            <button
              type="button"
              className={banqiMode === 'pvp' ? 'active' : ''}
              onClick={() => onChangeBanqiMode('pvp')}
            >
              同屏双人
            </button>
          </div>
          <span>
            {banqiMode === 'ai' && playerSide
              ? `你执${playerSide === 'red' ? '红' : '黑'}`
              : `未翻 ${remaining.hidden} 子`}
          </span>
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
              {winner === 'red' ? '红方' : '黑方'}清空对手获胜！（共 {history.length} 步）
            </div>
            <div className="gameover-inline-actions" style={{ gridTemplateColumns: '1fr' }}>
              <button type="button" className="wood-btn primary" onClick={onNewGame}>
                再来一盘暗棋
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

      {/* Remaining Counter Card */}
      <div className="card jieqi-captured-card">
        <div className="academy-section-head" style={{ marginBottom: 4 }}>
          <span className="academy-section-title">剩余子力</span>
          <span className="academy-progress-pill">未翻开 {remaining.hidden} / 32</span>
        </div>
        <div className="banqi-score-grid">
          <div className="banqi-score-box red">
            <span>红方剩余</span>
            <strong>{remaining.red}</strong>
          </div>
          <div className="banqi-score-box black">
            <span>黑方剩余</span>
            <strong>{remaining.black}</strong>
          </div>
        </div>
      </div>

      {/* Compact Banqi Rules Card */}
      <div className="card jieqi-rules-card">
        <div className="jieqi-rules-head">
          <HelpCircle size={14} />
          <span>暗棋（翻翻棋）规则</span>
        </div>
        <ul className="jieqi-rules-list">
          <li>
            <strong>首翻定色</strong>：32 子全盘混洗扣放，先手翻出什么颜色就执哪一方。
          </li>
          <li>
            <strong>大小顺序</strong>：帥 &gt; 仕 &gt; 相 &gt; 俥 &gt; 傌 &gt; 炮 &gt; 兵（同级可互吃）。
          </li>
          <li>
            <strong>两大特例</strong>：<strong>兵/卒可吃將/帥</strong>（反之不行）；<strong>炮/砲</strong>翻过任意 1 颗子可打对方任意大小的明子！
          </li>
        </ul>
      </div>
    </aside>
  );
};
