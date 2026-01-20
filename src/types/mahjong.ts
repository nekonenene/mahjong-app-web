// Basic Game Objects
export type Suit = 'man' | 'pin' | 'sou' | 'wind' | 'dragon';

export interface Tile {
  id: string; // Unique ID for React keys
  suit: Suit;
  value: number; // 1-9 for numbered, 1-4 for wind (ESWN), 1-3 for dragon (WGR)
  isRed?: boolean;
}

export interface Meld {
  type: 'chi' | 'pon' | 'kan' | 'ankan';
  tiles: Tile[];
}

export interface HandStructure {
  sets: Tile[][];
  pair?: Tile[];
  remaining: Tile[];
  type: 'standard' | 'chiitoitsu' | 'kokushi';
}

// Game State Types

export type GameMode = 'easy' | 'normal' | 'hard';

export interface Player {
  id: string;
  name: string;
  hand: Tile[];
  discards: Tile[];
  melds: Meld[];
  isDealer: boolean;
  score: number;
  isRiichi: boolean;
  isDoubleRiichi: boolean;
  riichiDiscardIndex: number | null;
  isTemporaryFuriten?: boolean; // Doujun Furiten
  isRiichiFuriten?: boolean;    // Permanent Furiten after Riichi miss
  isIppatsuEligible?: boolean;
}

export interface YakuResult {
  name: string;
  han: number;
}

export interface ScoreBreakdown {
  total: number;
  payments: { [key: number]: number };
  yakuLevel?: string;
  han?: number;
  fu?: number;
}

export interface PendingAction {
  canPon: boolean;
  canKan: boolean;
  canChi: boolean;
  canRon: boolean;
  actorIndex: number;
}

export interface GameState {
  wall: Tile[];
  players: Player[];
  currentPlayerIndex: number;
  turnCount: number;
  lastDiscardedTile: Tile | null;
  gameStatus: 'playing' | 'ended' | 'game_over';
  winner: Player | null; // Deprecated, use winners[0] if needed
  winners?: Player[];
  resultDetails?: {
    [playerIndex: number]: {
      hand: Tile[];
      yaku: YakuResult[];
      score: ScoreBreakdown;
      delta: number;
    }
  };
  winningHand: Tile[] | null; // Deprecated
  winningTile: Tile | null;
  yakuResult: YakuResult[] | null; // Deprecated
  scoreBreakdown: ScoreBreakdown | null; // Deprecated
  scoreDeltas: number[] | null;
  gameMode: GameMode;
  currentRound: number;
  roundWind: 'east' | 'south';
  honba: number;
  riichiSticks: number;
  turnState: 'drawing' | 'discarding' | 'interrupt_check' | 'riichi_declaring';
  doraIndicators: Tile[];
  uraDoraIndicators: Tile[];
  pendingAction: PendingAction | null;
  pendingCalls?: { [playerIndex: number]: PendingAction }; // Track ALL potential calls
  lastActionType?: 'draw' | 'discard' | 'call';
  isRinshanReplacement?: boolean;
  pendingKanExecution?: { // Store suspended Kan action during Chankan check
    actorIndex: number;
    tile: Tile; // The added tile
    matchMelds: Meld[]; // Only used for Kakan? Or just store necessary info to resume
    candidates: Tile[]; // Tiles to form Kan
  };
  isDebugMode: boolean;
}
