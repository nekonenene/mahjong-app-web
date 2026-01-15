import React from 'react';
import { motion } from 'framer-motion';
import type { GameMode } from '../types/mahjong';

interface TitleScreenProps {
  onStart: (mode: GameMode) => void;
}

const TitleScreen: React.FC<TitleScreenProps> = ({ onStart }) => {
  return (
    <div className="title-screen" style={{
      position: 'absolute', inset: 0, zIndex: 200,
      background: 'radial-gradient(circle at center, #1a472a 0%, #05100a 100%)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      color: '#c5a059', fontFamily: 'serif'
    }}>
      <motion.div
        initial={{ opacity: 0, y: -50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8 }}
      >
        <h1 style={{ fontSize: '6rem', margin: 0, textShadow: '0 4px 10px rgba(0,0,0,0.5)' }}>麻雀</h1>
        <p style={{ textAlign: 'center', fontSize: '1.2rem', color: '#a0b0a8', marginTop: -10, letterSpacing: '0.2rem' }}>MAHJONG</p>
      </motion.div>

      <motion.div
        style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 60 }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        <button
          className="menu-btn"
          onClick={() => onStart('east')}
          style={btnStyle}
        >
          東風戦 (East Only)
        </button>
        <button
          className="menu-btn"
          onClick={() => onStart('south')}
          style={btnStyle}
        >
          半荘戦 (Hanchan)
        </button>
      </motion.div>
    </div>
  );
};

const btnStyle: React.CSSProperties = {
  background: 'transparent',
  border: '2px solid #c5a059',
  color: '#c5a059',
  padding: '15px 40px',
  fontSize: '1.5rem',
  cursor: 'pointer',
  transition: 'all 0.2s',
  fontFamily: 'inherit',
  minWidth: '300px'
};

export default TitleScreen;
