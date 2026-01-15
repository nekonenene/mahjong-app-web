import React from 'react';
import { motion } from 'framer-motion';
import type { Tile as TileType } from '../types/mahjong';

interface TileProps {
  tile: TileType;
  onClick?: () => void;
  isOpponent?: boolean;
}

const Tile: React.FC<TileProps> = ({ tile, onClick, isOpponent }) => {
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

  return (
    <motion.div
      layoutId={tile.id}
      className={`tile suit-${tile.suit}`}
      onClick={onClick}
      whileHover={{ y: -10 }}
      whileTap={{ scale: 0.95 }}
    >
      <div className="tile-content">
        <span className="tile-value">{getLabel()}</span>
        <span className="tile-suit" style={{ fontSize: '0.6rem', position: 'absolute', bottom: '2px', right: '4px' }}>
          {tile.suit}
        </span>
      </div>
    </motion.div>
  );
};

export default Tile;
