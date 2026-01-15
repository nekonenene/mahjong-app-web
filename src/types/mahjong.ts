export type TileSuit = 'man' | 'pin' | 'sou' | 'wind' | 'dragon';

export interface Tile {
  suit: TileSuit;
  value: number; // 1-9 for suits, 1-4 for winds (ESWN), 1-3 for dragons (P, H, C)
  id: string; // Unique ID for keying in React
}

export type Wind = 'east' | 'south' | 'west' | 'north';
export type Dragon = 'white' | 'green' | 'red';

export interface Player {
  id: string;
  name: string;
  hand: Tile[];
  discards: Tile[];
  isDealer: boolean;
  score: number;
}

export interface GameState {
  wall: Tile[];
  players: Player[];
  currentPlayerIndex: number;
  turnCount: number;
  lastDiscardedTile: Tile | null;
  gameStatus: 'searching' | 'playing' | 'ended';
  winner: Player | null;
  winningHand: Tile[] | null;
}
