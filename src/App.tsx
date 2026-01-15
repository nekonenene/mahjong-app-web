import React, { useState, useEffect } from 'react';
import { Tile as TileType, GameState, Player } from './types/mahjong';
import { createWall, shuffleWall, sortHand } from './logic/engine';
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

    setGameState({
      wall: currentWall,
      players,
      currentPlayerIndex: 0,
      turnCount: 0,
      lastDiscardedTile: null,
      gameStatus: 'playing'
    });
  };

  const handleDiscard = (tileId: string) => {
    if (!gameState) return;

    const currentPlayer = { ...gameState.players[0] };
    const tileToDiscard = currentPlayer.hand.find(t => t.id === tileId);
    if (!tileToDiscard) return;

    // Remove from hand, add to discards
    currentPlayer.hand = currentPlayer.hand.filter(t => t.id !== tileId);
    currentPlayer.discards.push(tileToDiscard);

    // Update state and draw for CPU (simulated turn for now)
    const newPlayers = [...gameState.players];
    newPlayers[0] = currentPlayer;

    setGameState({
      ...gameState,
      players: newPlayers,
      lastDiscardedTile: tileToDiscard
    });

    // Simulate drawing a new tile immediately for simplicity in this demo
    setTimeout(() => drawTile(), 500);
  };

  const drawTile = () => {
    setGameState(prev => {
      if (!prev || prev.wall.length === 0) return prev;

      const newWall = [...prev.wall];
      const drawnTile = newWall.shift()!;
      const newPlayers = [...prev.players];
      newPlayers[0].hand = sortHand([...newPlayers[0].hand, drawnTile]);

      return {
        ...prev,
        wall: newWall,
        players: newPlayers
      };
    });
  };

  if (!gameState) return <div className="game-container">Loading...</div>;

  return (
    <div className="game-container">
      <div className="table-surface">
        {/* Discards Area */}
        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', display: 'grid', gridTemplateColumns: 'repeat(6, 40px)', gap: '4px' }}>
          {gameState.players[0].discards.map(t => (
            <div key={t.id} style={{ width: 40, height: 55, border: '1px solid #444' }}>
              <Tile tile={t} />
            </div>
          ))}
        </div>

        {/* Player Hand */}
        <div className="hand-container">
          {gameState.players[0].hand.map(tile => (
            <Tile
              key={tile.id}
              tile={tile}
              onClick={() => handleDiscard(tile.id)}
            />
          ))}
        </div>

        {/* Wall Count info */}
        <div style={{ position: 'absolute', top: 20, right: 20, fontSize: '1.2rem', color: 'var(--accent-gold)' }}>
          Wall: {gameState.wall.length} tiles left
        </div>
      </div>
    </div>
  );
};

export default App;
