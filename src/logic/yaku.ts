import { Tile, TileSuit, Meld } from '../types/mahjong';

export interface YakuResult {
  name: string;
  han: number;
}

export interface HandComposition {
  // A decomposed hand structure
  pair: Tile[]; // 2 tiles
  sets: { type: 'run' | 'triplet' | 'quad', tiles: Tile[], isOpen: boolean }[]; // 4 sets
  winningTile: Tile; // The tile that completed the hand
}

// Helpers
const isTerminalOrHonor = (t: Tile) => {
  return t.suit === 'dragon' || t.suit === 'wind' || t.value === 1 || t.value === 9;
};

const isDragon = (t: Tile) => t.suit === 'dragon';
const isWind = (t: Tile) => t.suit === 'wind';

export const evaluateYaku = (
  hand: Tile[],
  melds: Meld[],
  winningTile: Tile,
  isRon: boolean,
  isDealer: boolean, // For future scoring
  roundWind: number, // 1=East, 2=South...
  seatWind: number   // 1=East, 2=South...
): YakuResult[] => {
  // NOTE: This function assumes the hand IS already a winning hand (4 sets + 1 pair).
  // In a full implementation, we need the "Decomposition" of the hand (which tiles form which sets).
  // For MVP, we will try to infer or use simplified checks for things like Tanyao/Chinitsu which don't strictly require decomposition structure.

  // Combine hand and melds for checking global properties
  const allTiles = [...hand, ...melds.flatMap(m => m.tiles)];
  const yakuList: YakuResult[] = [];
  const isOpenHand = melds.some(m => true); // If any meld exists, it's open (Rough check, Ankan is closed but melds array structure might not differentiate yet)

  // --- 1. Tanyao (All Simples) ---
  // No 1, 9, Winds, Dragons
  const hasTerminal = allTiles.some(isTerminalOrHonor);
  if (!hasTerminal) {
    yakuList.push({ name: 'Tanyao', han: 1 });
  }

  // --- 2. Yakuhai (Dragons) ---
  // Check if we have a triplet of dragons
  // We need to count tiles generally
  const counts: Record<string, number> = {};
  allTiles.forEach(t => {
    const key = `${t.suit}-${t.value}`; // Value-based key
    counts[key] = (counts[key] || 0) + 1;
  });

  // White (1), Green (2), Red (3)
  if ((counts['dragon-1'] || 0) >= 3) yakuList.push({ name: 'Yakuhai (White)', han: 1 });
  if ((counts['dragon-2'] || 0) >= 3) yakuList.push({ name: 'Yakuhai (Green)', han: 1 });
  if ((counts['dragon-3'] || 0) >= 3) yakuList.push({ name: 'Yakuhai (Red)', han: 1 });

  // --- 3. Yakuhai (Winds) ---
  // Round Wind
  if ((counts[`wind-${roundWind}`] || 0) >= 3) yakuList.push({ name: 'Prevalent Wind', han: 1 });
  // Seat Wind
  if ((counts[`wind-${seatWind}`] || 0) >= 3) yakuList.push({ name: 'Seat Wind', han: 1 });

  // --- 4. Honitsu (Half Flush) ---
  // One suit + Honors
  const suits = new Set(allTiles.map(t => t.suit));
  const hasHonors = suits.has('wind') || suits.has('dragon');
  // Filter out honors to check main suit
  const mainSuits = Array.from(suits).filter(s => s !== 'wind' && s !== 'dragon');

  if (mainSuits.length === 1 && hasHonors) {
    yakuList.push({ name: 'Honitsu', han: isOpenHand ? 2 : 3 });
  }

  // --- 5. Chinitsu (Full Flush) ---
  // One suit only, no honors
  if (mainSuits.length === 1 && !hasHonors) {
    yakuList.push({ name: 'Chinitsu', han: isOpenHand ? 5 : 6 });
  }

  return yakuList;
};
