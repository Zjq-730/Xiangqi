import React from 'react';
import { EyeOff, Grid2x2, Swords } from 'lucide-react';

export type PlayVariant = 'standard' | 'jieqi' | 'banqi';

interface PlaySubNavProps {
  activeVariant: PlayVariant;
  onSelectVariant: (variant: PlayVariant) => void;
}

export const PlaySubNav: React.FC<PlaySubNavProps> = ({
  activeVariant,
  onSelectVariant,
}) => {
  return (
    <div className="play-subnav three-cols" role="tablist" aria-label="对弈玩法切换">
      <button
        type="button"
        role="tab"
        aria-selected={activeVariant === 'standard'}
        className={`play-subnav-btn ${activeVariant === 'standard' ? 'active' : ''}`}
        onClick={() => onSelectVariant('standard')}
      >
        <Swords size={13} />
        <span>标准象棋</span>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={activeVariant === 'jieqi'}
        className={`play-subnav-btn ${activeVariant === 'jieqi' ? 'active' : ''}`}
        onClick={() => onSelectVariant('jieqi')}
      >
        <EyeOff size={13} />
        <span>揭棋</span>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={activeVariant === 'banqi'}
        className={`play-subnav-btn ${activeVariant === 'banqi' ? 'active' : ''}`}
        onClick={() => onSelectVariant('banqi')}
      >
        <Grid2x2 size={13} />
        <span>暗棋</span>
      </button>
    </div>
  );
};
