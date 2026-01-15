import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Tile as TileType, GameState, Player, GameMode } from './types/mahjong';
import { createWall, shuffleWall, sortHand, checkWin } from './logic/engine';
import { getDiscardTile } from './logic/ai';
import { soundManager } from './logic/audio';
import Tile from './components/Tile';
import TitleScreen from './components/TitleScreen';
import './index.css';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState | null>(null);

  // Initial load - show menu
  useEffect(() => {
    // No auto init
  }, []);

  const startGame = (mode: GameMode) => {
    const wall = shuffleWall(createWall());

    // Simple 4-player setup
    const players: Player[] = [
      { id: 'player1', name: 'You', hand: [], discards: [], isDealer: true, score: 25000 },
      { id: 'player2', name: 'CPU 1', hand: [], discards: [], isDealer: false, score: 25000 },
      { id: 'player3', name: 'CPU 2', hand: [], discards: [], isDealer: false, score: 25000 },
      { id: 'player4', name: 'CPU 3', hand: [], discards: [], isDealer: false, score: 25000 },
    ];

    // Deal 13 tiles to each
    let currentWall = [...wall];
    players.forEach(p => {
      p.hand = sortHand(currentWall.splice(0, 13));
    });

    // Dealer draws the 14th tile
    players[0].hand = [...players[0].hand, currentWall.shift()!];

    setGameState({
      wall: currentWall,
      players,
      currentPlayerIndex: 0,
      turnCount: 0,
      lastDiscardedTile: null,
      gameStatus: 'playing',
      winner: null,
      winningHand: null,
      gameMode: mode,
      currentRound: 1,
      turnState: 'discarding', // Dealer starts in discarding phase after draw
      pendingAction: null
    });
  };

  const initGame = () => {
    // Reset to menu
    setGameState(null);
  };

  // AI Turn Handling
  useEffect(() => {
    if (!gameState || gameState.gameStatus !== 'playing') return;

    if (gameState.currentPlayerIndex !== 0 && gameState.turnState === 'discarding') {
      const timer = setTimeout(() => {
        handleCpuTurn();
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [gameState?.currentPlayerIndex, gameState?.gameStatus, gameState?.turnState]);

  const handleCpuTurn = () => {
    setGameState(prev => {
      if (!prev) return null;

      const cpuIndex = prev.currentPlayerIndex;
      const player = prev.players[cpuIndex];

      // Simple AI Discard
      const discardTile = getDiscardTile(player.hand);
      soundManager.playTileClick();

      const newHand = player.hand.filter(t => t.id !== discardTile.id);
      const newPlayers = [...prev.players];
      newPlayers[cpuIndex] = { ...player, hand: newHand, discards: [...player.discards, discardTile] };

      // Prepare next state
      let nextState = {
        ...prev,
        players: newPlayers,
        lastDiscardedTile: discardTile,
        turnState: 'drawing' as const // Next player will be drawing
      };

      // Proceed to next player
      return advanceTurn(nextState);
    });
  };

  const advanceTurn = (state: GameState): GameState => {
    const nextPlayerIndex = (state.currentPlayerIndex + 1) % 4;

    // Draw for next player
    if (state.wall.length === 0) {
      return { ...state, gameStatus: 'ended' };
    }

    const newWall = [...state.wall];
    const drawnTile = newWall.shift()!;
    // No sound for draw to keep it subtle

    const newPlayers = [...state.players];
    if (nextPlayerIndex === 0) {
      // Human: Append, don't sort yet
      newPlayers[nextPlayerIndex] = {
        ...newPlayers[nextPlayerIndex],
        hand: [...newPlayers[nextPlayerIndex].hand, drawnTile]
      };
    } else {
      // AI: Sort immediately
      newPlayers[nextPlayerIndex] = {
        ...newPlayers[nextPlayerIndex],
        hand: sortHand([...newPlayers[nextPlayerIndex].hand, drawnTile])
      };
    }

    return {
      ...state,
      wall: newWall,
      players: newPlayers,
      currentPlayerIndex: nextPlayerIndex,
      turnState: 'discarding' // After draw, it's discarding phase
    };
  };

  const handlePlayerDiscard = (tileId: string) => {
    if (!gameState || gameState.currentPlayerIndex !== 0 || gameState.gameStatus !== 'playing') return;

    const currentPlayer = { ...gameState.players[0] };
    const tileToDiscard = currentPlayer.hand.find(t => t.id === tileId);
    if (!tileToDiscard) return;

    soundManager.playTileClick();

    // Remove from hand, add to discards
    currentPlayer.hand = sortHand(currentPlayer.hand.filter(t => t.id !== tileId));
    currentPlayer.discards.push(tileToDiscard);

    const newPlayers = [...gameState.players];
    newPlayers[0] = currentPlayer;

    const nextState = {
      ...gameState,
      players: newPlayers,
      lastDiscardedTile: tileToDiscard,
      turnState: 'drawing' as const
    };

    setGameState(advanceTurn(nextState));
  };

  const handleTsumo = () => {
    if (!gameState || gameState.currentPlayerIndex !== 0) return;
    if (checkWin(gameState.players[0].hand)) {
      soundManager.playWin();
      setGameState(prev => prev ? {
        ...prev,
        gameStatus: 'ended',
        winner: prev.players[0],
        winningHand: prev.players[0].hand
      } : null);
    }
  };

  if (!gameState) return <TitleScreen onStart={startGame} />;

  return (
    <div className="game-container">
      <AnimatePresence>
        {gameState.winner && (
          <motion.div
            className="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <h1>{gameState.winner.name} Wins!</h1>
            <motion.div
              style={{ display: 'flex', gap: 8, marginBottom: 40 }}
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 200 }}
            >
              {gameState.winningHand?.map(t => <Tile key={t.id} tile={t} />)}
            </motion.div>
            <button className="btn-primary" onClick={initGame}>
              Back to Menu
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="table-surface">
        {/* Helper buttons (Mute) */}
        <div style={{ position: 'absolute', top: 20, left: 20, zIndex: 10 }}>
          <button onClick={() => soundManager.toggleMute()} style={{ background: 'none', border: '1px solid #444', color: '#888', padding: '5px 10px', cursor: 'pointer', borderRadius: 4 }}>
            Toggle Sound
          </button>
        </div>

        {/* Center Info Panel */}
        <div className="info-panel">
          <div style={{ color: '#888', fontSize: '0.9rem', marginBottom: 5 }}>WALL TILES</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#fff', marginBottom: 20 }}>{gameState.wall.length}</div>

          <div className={`turn-indicator ${gameState.currentPlayerIndex === 0 ? 'turn-active' : ''}`}>
            YOUR TURN
          </div>
          {gameState.currentPlayerIndex !== 0 && (
            <div style={{ color: '#666', fontSize: '0.8rem', marginTop: 10 }}>
              {gameState.players[gameState.currentPlayerIndex].name} Thinking...
            </div>
          )}

          <div style={{ marginTop: 20, fontSize: '0.8rem', color: '#aaa', borderTop: '1px solid #444', paddingTop: 10 }}>
            {gameState.gameMode === 'east' ? 'Tonpuu (East)' : 'Hanchan (South)'}
            <br />Round {gameState.currentRound}
          </div>
        </div>

        {/* Discards Area */}
        <div className="discards-area" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {/* Player 1 (Bottom) */}
          <div style={{ position: 'absolute', bottom: 130, left: '50%', transform: 'translateX(-50%)', display: 'flex', flexWrap: 'wrap', width: 340, justifyContent: 'center', gap: 2 }}>
            {gameState.players[0].discards.map(t => <div key={t.id} style={{ transform: 'scale(0.8)' }}><Tile tile={t} /></div>)}
          </div>
          {/* Player 2 (Right) */}
          <div style={{ position: 'absolute', right: 130, top: '50%', transform: 'translateY(-50%) rotate(-90deg)', display: 'flex', flexWrap: 'wrap', width: 340, justifyContent: 'center', gap: 2 }}>
            {gameState.players[1].discards.map(t => <div key={t.id} style={{ transform: 'scale(0.8)' }}><Tile tile={t} /></div>)}
          </div>
          {/* Player 3 (Top) */}
          <div style={{ position: 'absolute', top: 130, left: '50%', transform: 'translateX(-50%) rotate(180deg)', display: 'flex', flexWrap: 'wrap', width: 340, justifyContent: 'center', gap: 2 }}>
            {gameState.players[2].discards.map(t => <div key={t.id} style={{ transform: 'scale(0.8)' }}><Tile tile={t} /></div>)}
          </div>
          {/* Player 4 (Left) */}
          <div style={{ position: 'absolute', left: 130, top: '50%', transform: 'translateY(-50%) rotate(90deg)', display: 'flex', flexWrap: 'wrap', width: 340, justifyContent: 'center', gap: 2 }}>
            {gameState.players[3].discards.map(t => <div key={t.id} style={{ transform: 'scale(0.8)' }}><Tile tile={t} /></div>)}
          </div>
        </div>

        {/* Player Hand */}
        <div className="hand-container">
          {gameState.players[0].hand.map((tile, i) => (
            <div key={tile.id} style={{ margin: i === 13 ? '0 0 0 15px' : '0' }}>
              <Tile
                tile={tile}
                onClick={() => handlePlayerDiscard(tile.id)}
              />
            </div>
          ))}
          {/* Win Button */}
          <AnimatePresence>
            {gameState.currentPlayerIndex === 0 && checkWin(gameState.players[0].hand) && (
              <motion.button
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={handleTsumo}
                style={{
                  position: 'absolute', top: -80, right: 0,
                  background: 'linear-gradient(45deg, #d32f2f, #ff5252)',
                  color: 'white', border: '2px solid #fff',
                  padding: '10px 40px', borderRadius: 50, fontSize: '1.8rem',
                  fontWeight: '900', cursor: 'pointer',
                  boxShadow: '0 0 20px rgba(255, 82, 82, 0.6)',
                  zIndex: 20,
                  textTransform: 'uppercase',
                  fontStyle: 'italic'
                }}
              >
                Tsumo!
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        {/* Other players hands (Simple representation) */}
        <div style={{ position: 'absolute', right: 20, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column-reverse' }}>
          {gameState.players[1].hand.map((_, i) => (
            <div key={i} style={{ width: 24, height: 16, background: '#133520', border: '1px solid #081d11', borderRadius: 2 }} />
          ))}
        </div>
        <div style={{ position: 'absolute', top: 20, left: '50%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'row-reverse' }}>
          {gameState.players[2].hand.map((_, i) => (
            <div key={i} style={{ width: 16, height: 24, background: '#133520', border: '1px solid #081d11', borderRadius: 2 }} />
          ))}
        </div>
        <div style={{ position: 'absolute', left: 20, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column' }}>
          {gameState.players[3].hand.map((_, i) => (
            <div key={i} style={{ width: 24, height: 16, background: '#133520', border: '1px solid #081d11', borderRadius: 2 }} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default App;
