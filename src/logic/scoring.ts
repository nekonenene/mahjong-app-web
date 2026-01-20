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

  // 4. Wait Fu (+2 for Penchan, Kanchan, Tanki)
  // Check if winning tile completes a Pair (Tanki) or a bad-wait Sequence.

  let waitFu = 0;
  let isTanki = false;

  // Check Tanki (Pair Wait)
  if (structure.pair && structure.pair.length > 0) {
    if (structure.pair[0].value === winningTile.value && structure.pair[0].suit === winningTile.suit) {
      // Winning tile matches pair.
      // It IS Tanki if the pair was the "waiting" part.
      // In a completed hand, the pair is just a pair.
      // But if we interpret it as Tanki, the other sets must be complete.
      // Since getWinningStructure returns valid sets + pair, if the winning tile IS the pair tile,
      // it means we finished on the pair.
      isTanki = true;
      waitFu = 2;
    }
  }

  // Check Sequence Waits (Kanchan / Penchan)
  // Only check if NOT Tanki (Tanki takes precedence or is exclusive structure-wise)
  // If we found Tanki, we usually stop?
  // Well, if 4-4-5-6-7, winning on 4. Could be 4-4 (Head) + 5-6-7. Tanki.
  // Could be 4-5-6 + 4-7(wait). Not possible.
  // Standard: If Tanki, +2.

  if (!isTanki) {
    // Check sets
    // We look for a Sequence that contains the winning tile in a position causing Penchan/Kanchan.
    // Note: A tile could technically be in multiple sets? No, structure separates them.
    // We find the set that *could* be the winning one.
    // Since we don't know EXACTLY which set was "last", we assume strict interpretation:
    // If the structure *requires* a bad wait to form this specific arrangement with this winning tile, valid?
    // Actually, we just check if the winning tile *matches* the "Bad Wait" pattern in the matched set.

    // Simplification: Iterate all sets. If winning tile is found in a sequence:
    // Check its role.
    // If we find a "Ryanmen" role (Good Wait), we might prefer that (0 Fu).
    // If we only find "Bad Wait" roles, we add 2 Fu.
    // Since structure is fixed, let's just check the set that has the tile.

    /*
      Problem: Hand has 2,3,4 of Man. Winning tile 3 Man.
      Was it 2,4 waiting for 3 (Kanchan)? Or 2,3 waiting for 1/4 (Ryanmen) then 4 was already there?
      Wait, if I have 2,3,4 completed.
      If I won on 3. The wait *must* have been Kanchan (2+4 waiting for 3).
       - Because 2+3 wait is 1-4. 3 is not a win.
       - 3+4 wait is 2-5. 3 is not a win.
      If I won on 2. 
       - Could be 3+4 wait (2-5). Ryanmen.
       - Could be 1+2 wait (3). No.
      If I won on 3 in 1-2-3.
       - 1+2 wait is 3. Penchan! (+2).
      
      So:
      - Middle tile of sequence (e.g. 2 in 1-2-3): Kanchan.
      - 3 in 1-2-3: Penchan.
      - 7 in 7-8-9: Penchan.
      - Ends (1 in 1-2-3, 9 in 7-8-9)?
        - 1 is Ryanmen side? No.
        - 2+3 waits for 1. 
        - 1 in 1-2-3 is a Ryanmen wait (waiting on 1 from 2-3). 0 Fu.
        - 9 in 7-8-9 is Ryanmen (waiting on 9 from 7-8). 0 Fu.
      
      Summary:
      - Value is Middle (val = setMin + 1): Kanchan (+2)
      - Value is 3 (and Low=1): Penchan (+2)
      - Value is 7 (and Low=7): Penchan (+2) ?? 
        - Wait. 7-8-9. Low is 7. High is 9.
        - If I have 8-9. Wait is 7.
        - So winning on 7 is Penchan.
    */

    for (const set of structure.sets) {
      // Check if tile is in this set
      if (set[0].suit === winningTile.suit && set.some(t => t.value === winningTile.value)) {
        // Check if Sequence
        if (set[0].value !== set[1].value) {
          const minVal = set[0].value;
          // Is Winning Tile the Middle? (Kanchan)
          if (winningTile.value === minVal + 1) {
            waitFu = 2;
            break; // Found a valid reason for +2. (Assuming structure implies this was the wait)
          }
          // Is Winning Tile 3 in 1-2-3? (Penchan)
          if (minVal === 1 && winningTile.value === 3) {
            waitFu = 2;
            break;
          }
          // Is Winning Tile 7 in 7-8-9? (Penchan)
          // set is [7,8,9]. min=7. Winning=7.
          if (minVal === 7 && winningTile.value === 7) {
            waitFu = 2;
            break;
          }
        }
      }
    }
  }

  fu += waitFu;

  if (!context.isRon) { // Tsumo
    // Check if Pinfu conditions roughly met?
    // For now, always +2 for Tsumo unless we are sure.
    // Pinfu Tsumo check: If Pinfu (all sequences, no valued pair, ryanmen), Fu is exactly 20 (no wait fu, no tsumo fu).
    // If we have Wait Fu (+2), then it's NOT Pinfu. So we add Tsumo (+2).
    // If we have NO Wait Fu (Ryanmen), and No pair/set Fu, it MIGHT be Pinfu.
    // If Pinfu, Tsumo=+0.
    // How to strictly adhere?
    // Passed structure structure.type? "standard".
    // Let's assume Pinfu detection is handled by Yaku logic setting context?
    // No, calculateFu is separate.
    // If Pinfu, we should return 20.
    // Implementation: If `fu === 20` (before Tsumo add) AND Hand is Menzen AND No Valued Pair AND Ryanmen (waitFu=0).
    // Then we skip Tsumo +2.
    // But `structure.sets` checks for triplets?
    // Let's check:
    // - No Triplets/Quads (all sequences).
    // - No Valued Pair (checked in Step 5).
    // - Ryanmen (waitFu == 0).
    // - Menzen.

    // Check for valued pair points (we haven't calculated step 5 yet).
    // Let's defer Tsumo update until after Step 5? 
    // Or do it now optimistically?
    // Let's do Tsumo add at end?
  } else {
    // Ron 
  }

  // Revised Tsumo logic placement:
  // Move Tsumo (+2) to after structural checks to correctly detect Pinfu exception.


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

  // Apply Wait Fu
  fu += waitFu;

  // Tsumo Fu Logic (Moved to end to check Pinfu)
  if (!context.isRon) { // Tsumo
    // Pinfu Tsumo Exception:
    // If we have NO bonus fu (Wait=0, Pair=0, Sets=0, Hand=Menzen), it's Pinfu Tsumo.
    // Current 'fu' includes Base(20) + Wait + Pair + Sets.
    // Menzen Ron check (+10) is above, but we are in Tsumo block.
    // If fu == 20 at this point, it is Pinfu.
    if (fu === 20 && context.isMenzen) {
      // Pinfu Tsumo -> Keep at 20 (Do not add 2)
    } else {
      // Normal Tsumo or Open Pinfu Tsumo (Open Pinfu gets 2 fu? No, Open Pinfu doesn't exist as Yaku, so just open hand).
      // Standard: Add 2 Fu.
      fu += 2;
    }
  }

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
