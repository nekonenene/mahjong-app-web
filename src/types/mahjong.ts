export interface ScoreBreakdown {
  total: number;
  payments: { [playerIndex: number]: number };
  yakuLevel: string;
}

export type TileSuit = 'man' | 'pin' | 'sou' | 'wind' | 'dragon';

export interface Tile {
  suit: TileSuit;
  value: number; // 1-9 for suits, 1-4 for winds (ESWN), 1-3 for dragons (P, H, C)
  id: string; // Unique ID for keying in React
}

export type Wind = 'east' | 'south' | 'west' | 'north';
export type Dragon = 'white' | 'green' | 'red';

export type MeldType = 'pon' | 'chi' | 'kan';

export interface Meld {
  type: MeldType;
  tiles: Tile[];
}

export interface Player {
  id: string;
  name: string;
  hand: Tile[];
  discards: Tile[];
  melds: Meld[]; // Open sets
  isDealer: boolean;
  score: number;
  isRiichi: boolean;
  isDoubleRiichi: boolean; // First turn Riichi
  riichiDiscardIndex: number | null; // Index of the tile stored in discards that was the declaration
}

export type GameMode = 'east' | 'south'; // Tonpuusen (East only) or Hanchan (South)
export type TurnState = 'drawing' | 'discarding' | 'interrupt_check' | 'riichi_declaring';

export interface GameState {
  wall: Tile[];
  players: Player[];
  currentPlayerIndex: number;
  turnCount: number;
  lastDiscardedTile: Tile | null;
  gameStatus: 'menu' | 'playing' | 'ended'; // Added 'menu'
  winner: Player | null;
  winningHand: Tile[] | null;
  yakuResult?: { name: string; han: number }[] | null;
  scoreBreakdown?: ScoreBreakdown | null;

  // New Fields
  gameMode: GameMode;
  currentRound: number; // 1 = East 1, 2 = East 2, etc.
  roundWind: 'east' | 'south'; // Prevailing Wind
  honba: number;       // Number of repeat counters (300 pts)
  riichiSticks: number; // Number of Riichi sticks on table (1000 pts)
  turnState: TurnState;
  lastActionType?: 'draw' | 'call' | null;
  isDebugMode?: boolean;
  doraIndicators: Tile[]; // Tiles revealed in the dead wall to indicate Dora (Next value is Dora)
  pendingAction: {
    canPon: boolean;
    canChi: boolean;
    canKan: boolean;
    canRon: boolean;
    actorIndex: number; // Who can act? (For now simplified to just Human or specific check)
  } | null;
}
