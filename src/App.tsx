import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Tile as TileType, GameState, Player } from './types/mahjong';
import { createWall, shuffleWall, sortHand, checkWin } from './logic/engine';
import { getDiscardTile } from './logic/ai';
import Tile from './components/Tile';
import './index.css';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState | null>(null);

  useEffect(() => {
    initGame();
  }, []);

  const initGame = () => {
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
    players[0].hand = sortHand([...players[0].hand, currentWall.shift()!]);

    setGameState({
      wall: currentWall,
      players,
      currentPlayerIndex: 0,
      turnCount: 0,
      lastDiscardedTile: null,
      gameStatus: 'playing',
      winner: null,
      winningHand: null
    });
  };

  // AI Turn Handling
  useEffect(() => {
    if (!gameState || gameState.gameStatus !== 'playing') return;

    if (gameState.currentPlayerIndex !== 0) {
      const timer = setTimeout(() => {
        handleCpuTurn();
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [gameState?.currentPlayerIndex, gameState?.gameStatus]);

  const handleCpuTurn = () => {
    setGameState(prev => {
      if (!prev) return null;

      const cpuIndex = prev.currentPlayerIndex;
      const player = prev.players[cpuIndex];

      // Simple AI Discard
      const discardTile = getDiscardTile(player.hand);

      const newHand = player.hand.filter(t => t.id !== discardTile.id);
      const newPlayers = [...prev.players];
      newPlayers[cpuIndex] = { ...player, hand: newHand, discards: [...player.discards, discardTile] };

      // Prepare next state
      let nextState = {
        ...prev,
        players: newPlayers,
        lastDiscardedTile: discardTile,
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

    const newPlayers = [...state.players];
    newPlayers[nextPlayerIndex] = {
      ...newPlayers[nextPlayerIndex],
      hand: sortHand([...newPlayers[nextPlayerIndex].hand, drawnTile])
    };

    return {
      ...state,
      wall: newWall,
      players: newPlayers,
      currentPlayerIndex: nextPlayerIndex
    };
  };

  const handlePlayerDiscard = (tileId: string) => {
    if (!gameState || gameState.currentPlayerIndex !== 0 || gameState.gameStatus !== 'playing') return;

    const currentPlayer = { ...gameState.players[0] };
    const tileToDiscard = currentPlayer.hand.find(t => t.id === tileId);
    if (!tileToDiscard) return;

    // Remove from hand, add to discards
    currentPlayer.hand = currentPlayer.hand.filter(t => t.id !== tileId);
    currentPlayer.discards.push(tileToDiscard);

    const newPlayers = [...gameState.players];
    newPlayers[0] = currentPlayer;

    const nextState = {
      ...gameState,
      players: newPlayers,
      lastDiscardedTile: tileToDiscard
    };

    setGameState(advanceTurn(nextState));
  };

  const handleTsumo = () => {
    if (!gameState || gameState.currentPlayerIndex !== 0) return;
    if (checkWin(gameState.players[0].hand)) {
      setGameState(prev => prev ? {
        ...prev,
        gameStatus: 'ended',
        winner: prev.players[0],
        winningHand: prev.players[0].hand
      } : null);
    }
  };

  if (!gameState) return <div className="game-container">Loading...</div>;

  return (
    <div className="game-container">
      {gameState.winner && (
        <div className="winner-overlay" style={{
          position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 100,
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
        }}>
          <h1>{gameState.winner.name} Wins!</h1>
          <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
            {gameState.winningHand?.map(t => <Tile key={t.id} tile={t} />)}
          </div>
          <button onClick={initGame} style={{
            padding: '10px 30px', fontSize: '1.2rem', background: 'var(--accent-gold)',
            border: 'none', borderRadius: 4, cursor: 'pointer', fontWeight: 'bold'
          }}>
            Play Again
          </button>
        </div>
      )}

      <div className="table-surface">
        {/* Draw Pile / Wall Info */}
        <div style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          width: 250, height: 250, display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexDirection: 'column', color: '#888', pointerEvents: 'none'
        }}>
          <div style={{ fontSize: '0.9rem', marginBottom: 8 }}>Wall: {gameState.wall.length}</div>
          <div style={{ fontSize: '1.5rem', color: 'var(--accent-gold)', fontWeight: 'bold' }}>
            {gameState.players[gameState.currentPlayerIndex].name}'s Turn
          </div>
          {gameState.currentPlayerIndex !== 0 && (
            <div style={{ fontSize: '0.8rem', marginTop: 4 }}>Thinking...</div>
          )}
        </div>

        {/* Discards Area */}
        <div className="discards-area" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {/* Player 1 (Bottom) */}
          <div style={{ position: 'absolute', bottom: 120, left: '50%', transform: 'translateX(-50%)', display: 'flex', flexWrap: 'wrap', width: 300, justifyContent: 'center', gap: 2 }}>
            {gameState.players[0].discards.map(t => <div key={t.id} style={{ transform: 'scale(0.8)' }}><Tile tile={t} /></div>)}
          </div>
          {/* Player 2 (Right) */}
          <div style={{ position: 'absolute', right: 120, top: '50%', transform: 'translateY(-50%) rotate(-90deg)', display: 'flex', flexWrap: 'wrap', width: 300, justifyContent: 'center', gap: 2 }}>
            {gameState.players[1].discards.map(t => <div key={t.id} style={{ transform: 'scale(0.8)' }}><Tile tile={t} /></div>)}
          </div>
          {/* Player 3 (Top) */}
          <div style={{ position: 'absolute', top: 120, left: '50%', transform: 'translateX(-50%) rotate(180deg)', display: 'flex', flexWrap: 'wrap', width: 300, justifyContent: 'center', gap: 2 }}>
            {gameState.players[2].discards.map(t => <div key={t.id} style={{ transform: 'scale(0.8)' }}><Tile tile={t} /></div>)}
          </div>
          {/* Player 4 (Left) */}
          <div style={{ position: 'absolute', left: 120, top: '50%', transform: 'translateY(-50%) rotate(90deg)', display: 'flex', flexWrap: 'wrap', width: 300, justifyContent: 'center', gap: 2 }}>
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
          {gameState.currentPlayerIndex === 0 && checkWin(gameState.players[0].hand) && (
            <motion.button
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={handleTsumo}
              style={{
                position: 'absolute', top: -70, right: 20,
                background: '#d32f2f', color: 'white', border: 'none',
                padding: '15px 30px', borderRadius: 50, fontSize: '1.5rem',
                fontWeight: 'bold', cursor: 'pointer', boxShadow: '0 4px 20px rgba(0,0,0,0.6)',
                zIndex: 20
              }}
            >
              TSUMO!
            </motion.button>
          )}
        </div>

        {/* Other players hands (Simple representation) */}
        {/* Right - CPU 1 */}
        <div style={{ position: 'absolute', right: 20, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column-reverse' }}>
          {gameState.players[1].hand.map((_, i) => (
            <div key={i} style={{ width: 24, height: 16, background: '#133520', border: '1px solid #081d11', borderRadius: 2 }} />
          ))}
        </div>
        {/* Top - CPU 2 */}
        <div style={{ position: 'absolute', top: 20, left: '50%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'row-reverse' }}>
          {gameState.players[2].hand.map((_, i) => (
            <div key={i} style={{ width: 16, height: 24, background: '#133520', border: '1px solid #081d11', borderRadius: 2 }} />
          ))}
        </div>
        {/* Left - CPU 3 */}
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
