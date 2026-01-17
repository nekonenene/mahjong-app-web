import type { Tile, Meld, HandStructure } from '../types/mahjong';
import { isTerminalOrHonor } from './engine';

export interface ScoreResult {
  total: number;
  payments: { [key: number]: number }; // Who pays what. Index: amount
}

export const calculateFu = (
  structure: HandStructure,
  melds: Meld[],
  winningTile: Tile,
  context: {
    isRon: boolean;
    isMenzen: boolean;
    roundWind: 'east' | 'south'; // simplified
    seatWind: 'east' | 'south' | 'west' | 'north';
  }
): number => {
  // 1. Base Fu
  let fu = 20;

  // Chiitoitsu is fixed 25 Fu
  if (structure.type === 'chiitoitsu') {
    return 25;
  }
  // Kokushi is typically ignored for Fu (Yakuman fixed), but some count as 20 or 30.
  // We'll return 20 as placeholder if it flows here, or handle in score.
  if (structure.type === 'kokushi') {
    return 20;
  }

  // 2. Menzen Ron (+10)
  if (context.isMenzen && context.isRon) {
    fu += 10;
  }

  // 3. Tsumo (+2) 
  // Exception: Pinfu Tsumo (Standard) => 20 Fu.
  // We add 2 usually. Checks for Pinfu handled by lack of other Fu + Tsumo=2?
  // Actually Pinfu Tsumo is a specific Yaku case where Fu is fixed to 20 (no Tsumo points).
  // But usually we Calculate Fu first.
  // If Pinfu criteria met AND Tsumo, Fu stays 20? 
  // Let's stick to standard additive: If Tsumo, +2.
  // If Pinfu Tsumo, the Yaku "Pinfu" is lost if we take +2 Fu (since Pinfu requires no fu).
  // BUT "Menzen Tsumo" yaku exists.
  // Rule: Pinfu Tsumo = 20 Fu (No +2).
  //       Non-Pinfu Tsumo = Base + 2.
  // 
  // To detect Pinfu-check compliance here requires checking sets/pair/wait.
  // For MVP, we'll just add the standard Fu points. 
  // If the result is 20 Fu and Tsumo, it's Pinfu Tsumo.
  // If we add 2, it becomes 22 -> round to 30. Correct for non-Pinfu.
  // Logic: Always add 2 for Tsumo. Pinfu verification logic in Yaku calculator will see 20 Fu?
  // No, Yaku calculation usually happens first or parallel.
  // Standard algo:
  // IF (Pinfu conditions met) AND Tsumo: Fu = 20.
  // ELSE IF Tsumo: Fu += 2.

  // Let's detect Pinfu-ish structural properties to omit +2?
  // Pinfu: All Runs, No Valued Pair, Ryanmen Wait.

  // Checking Wait Type
  // 4. Wait Fu (+2 for Penchan, Kanchan, Tanki)
  // We need to know which set the winningTile completed.
  // structure.sets has the completed sets.

  // Identify the set containing the winning tile.
  // But winning tile could complete multiple potential sets if we didn't track it.
  // `structure` doesn't explicitly say "this set was completed by win".
  // However, `getWinningStructure` usually constructs sets.

  // Simplified Wait Check:
  // If we can interpret the hand as Ryanmen, we take 0 Fu.
  // If we MUST interpret as Pen/Kan/Tanki, we take 2 Fu.
  // This is complex. For MVP, assume Ryanmen (0 Fu) unless obvious?
  // Let's check Tanki (Pair wait).
  // If winningTile matches Pair and Pair is the 'completed' part.

  // We'll skip complex wait detection for this repair step to ensure stability.
  // Defaulting to "Good Wait" (0 Fu).

  if (!context.isRon) { // Tsumo
    // Check if Pinfu conditions roughly met?
    // For now, always +2 for Tsumo unless we are sure.
    fu += 2;
  }

  // 5. Pair Fu
  // Dragon, Seat Wind, Round Wind: +2
  if (structure.pair) {
    const p = structure.pair[0];
    if (p.suit === 'dragon') fu += 2;
    if (p.suit === 'wind') {
      if (p.value === (context.roundWind === 'east' ? 1 : 2)) fu += 2;
      // Seat Wind Map: E=1, S=2, W=3, N=4
      const seatVal = { east: 1, south: 2, west: 3, north: 4 }[context.seatWind];
      if (p.value === seatVal) fu += 2;
    }
  }

  // 6. Sets Fu (Triplets/Quads)
  structure.sets.forEach(set => {
    // Check if Run or Triplet
    if (set[0].value === set[1].value) {
      // Triplet (or Quad, need to check length or if it came from Meld)
      const isTerminal = isTerminalOrHonor(set[0]);
      let val = 2; // Simple Closed Triplet base
      if (isTerminal) val *= 2;

      // Open vs Closed?
      // Melds are Open.
      // Hand Sets are Closed (unless Ron win on that set? If Ron, the winning set is considered Open?
      // Actually:
      // Anko (Closed Triplet) = 4 / 8
      // Minko (Open Triplet) = 2 / 4

      // Determine if this set is Open or Closed.
      // If it's in `melds`, it's Open (unless Ankan).
      // If it's in Hand (structure.sets includes both?), checking reference.
      // `structure.sets` includes flattened sets. We need to cross ref with `melds`.

      // const isMeld = melds.some(m => m.tiles === set); // Ref check might fail if recreated.
      // Better: check if it came from melds.
      // For MVP, we assume `melds` passed in are the open ones.

      // We need to know if `set` corresponds to a Meld.
      // Let's assume structure.sets are just tile arrays.
      // We can check if any Meld in `melds` has same tiles?

      // Let's check if this set is 'Closed'.
      // A set is closed if it's NOT in melds.
      // EXCEPTION: Ron winning tile makes the specific triplet Open (Minko).

      // Let's simplified: 
      // All sets in structure are considered.
      // If set is in `melds` (by value match?), it is Open (except Ankan).
      // Else it is Closed.

      // Simplified:
      let isOpen = false;
      const matchedMeld = melds.find(m => m.tiles.length === set.length && m.tiles[0].suit === set[0].suit && m.tiles[0].value === set[0].value);

      if (matchedMeld) {
        if (matchedMeld.type !== 'ankan') isOpen = true;
      } else {
        // It's in hand.
        // If Ron, and this set contains the winning tile, it counts as Open?
        // Only if it's a Triplet completed by Ron.
        if (context.isRon && set.some(t => t.id === winningTile.id)) {
          isOpen = true;
        }
      }

      let score = 2; // Base Minko Simple
      if (isTerminal) score *= 2; // Minko Terminal (4)
      if (!isOpen) score *= 2; // Anko (4 or 8)

      // Kan Check (x4) - checking length=4
      if (set.length === 4) score *= 4;

      fu += score;
    }
  });

  // Round up to nearest 10
  if (fu === 20 && !context.isMenzen) {
    // Open Hand 20 Fu -> Special case for "Eating Pinfu" (Kuitan) often becomes 30?
    // Rules vary. Usually Open Pinfu is 30 Fu (20 round -> 30? No, straight 30 floor).
    // Actually, usually min Fu is 30 for Open hand? Or 20 possible?
    // 20 Fu is only for Menzen Pinfu Tsumo.
    // If Open, base is 20. But usually impossible to have 0 additions?
    // If you have Open Run + Open Run + ... 
    // Usually Open Pinfu is 30 Fu.
    fu = 30;
  }

  return Math.ceil(fu / 10) * 10;
};

export const calculateScore = (
  han: number,
  fu: number,
  isDealer: boolean,
  isRon: boolean,
  winnerIndex: number, // 0-3
  loserIndex: number | null, // null if Tsumo
  honba: number = 0,
  dealerIndex: number = 0 // Default to 0 if not provided, but should be passed
): ScoreResult => {
  // Cap Fu? 
  // Common caps: if Han >= 5, Fu ignored (Mangan+).

  let basicPoints = 0;

  if (han >= 13) basicPoints = 8000; // Yakuman
  else if (han >= 11) basicPoints = 6000; // Sanbaiman
  else if (han >= 8) basicPoints = 4000; // Baiman
  else if (han >= 6) basicPoints = 3000; // Haneman
  else if (han >= 5) basicPoints = 2000; // Mangan
  else {
    // Normal calculation: fu * 2^(2+han)
    basicPoints = fu * Math.pow(2, 2 + han);
    if (basicPoints > 2000) basicPoints = 2000; // Mangan cap
  }

  // Calculate Payment
  // Dealer Win: 6x Basic
  // Non-Dealer Win: 4x Basic

  const payments: { [key: number]: number } = {};
  let total = 0;

  if (isRon) {
    // Loser pays all
    // Base Points
    let pointVal = 0;
    if (isDealer) pointVal = Math.ceil((basicPoints * 6) / 100) * 100;
    else pointVal = Math.ceil((basicPoints * 4) / 100) * 100;

    // Honba (300 per counter)
    pointVal += (honba * 300);

    if (loserIndex !== null) {
      payments[loserIndex] = pointVal;
      total = pointVal;
    }
  } else {
    // Tsumo
    // Honba payment: Everyone pays 100 * honba

    if (isDealer) {
      // Dealer Win (Everyone pays 2x Basic)
      const pay = Math.ceil((basicPoints * 2) / 100) * 100;

      [0, 1, 2, 3].forEach(i => {
        if (i !== winnerIndex) {
          payments[i] = pay + (100 * honba);
          total += payments[i];
        }
      });
    } else {
      // Non-Dealer Win
      // Dealer pays 2x Basic, Others 1x Basic
      const dealerPay = Math.ceil((basicPoints * 2) / 100) * 100;
      const otherPay = Math.ceil((basicPoints) / 100) * 100;

      [0, 1, 2, 3].forEach(i => {
        if (i !== winnerIndex) {
          let p = (i === dealerIndex) ? dealerPay : otherPay;
          p += (100 * honba);
          payments[i] = p;
          total += p;
        }
      });
    }
  }

  return {
    total,
    payments
  };
};
