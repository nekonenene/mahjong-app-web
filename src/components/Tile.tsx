import React from 'react';
import { motion } from 'framer-motion';
import type { Tile as TileType } from '../types/mahjong';

interface TileProps {
  tile: TileType;
  onClick?: () => void;
  isOpponent?: boolean;
  isDora?: boolean;
}

const Tile: React.FC<TileProps> = ({ tile, onClick, isOpponent, isDora }) => {
  if (isOpponent) {
    return (
      <div className="tile opponent-tile" style={{ backgroundColor: '#2e7d32' }}>
        <div style={{ width: '100%', height: '100%', border: '2px solid rgba(255,255,255,0.1)', borderRadius: '4px' }} />
      </div>
    );
  }

  const getLabel = () => {
    if (tile.suit === 'wind') {
      const winds = ['東', '南', '西', '北'];
      return winds[tile.value - 1];
    }
    if (tile.suit === 'dragon') {
      const dragons = ['白', '發', '中'];
      return dragons[tile.value - 1];
    }
    return tile.value;
  };

  // Glow if Red Dora or Regular Dora
  const hasGlow = tile.isRed || isDora;

  return (
    <motion.div
      layoutId={tile.id}
      className={`tile suit-${tile.suit}`}
      onClick={onClick}
      whileHover={{ y: -10 }}
      whileTap={{ scale: 0.95 }}
      style={{
        boxShadow: hasGlow ? 'inset 0 0 12px 2px rgba(255, 80, 80, 0.6), 0 0 8px rgba(255, 80, 80, 0.4)' : undefined,
      }}
    >
      <div className="tile-content" style={{ position: 'relative' }}>
        <span className="tile-value" style={{ fontWeight: tile.isRed ? 'bold' : undefined }}>{getLabel()}</span>
        <span className="tile-suit" style={{ fontSize: '0.6rem', position: 'absolute', bottom: '2px', right: '4px' }}>
          {tile.suit}
        </span>
        {tile.isRed && (
          <div style={{
            position: 'absolute',
            top: '6px', right: '6px',
            width: '8px', height: '8px',
            background: '#f44336', borderRadius: '50%',
            boxShadow: '0 0 2px rgba(0,0,0,0.3)',
            zIndex: 0
          }} />
        )}
      </div>
    </motion.div>
  );
};

export default Tile;
