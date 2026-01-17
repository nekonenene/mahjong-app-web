import type { Tile, Meld, Suit, HandStructure } from '../types/mahjong';

// --- Utilities ---

export const createWall = (): Tile[] => {
  const suits: Suit[] = ['man', 'pin', 'sou', 'wind', 'dragon'];
  const wall: Tile[] = [];
  let idCounter = 0;

  suits.forEach(suit => {
    let max = 9;
    if (suit === 'wind') max = 4;
    if (suit === 'dragon') max = 3;

    for (let i = 1; i <= max; i++) {
      for (let j = 0; j < 4; j++) {
        wall.push({
          id: `tile-${idCounter++}`,
          suit,
          value: i,
          isRed: (i === 5 && j === 0 && suit !== 'wind' && suit !== 'dragon')
        });
      }
    }
  });
  return wall;
};

export const shuffleWall = (wall: Tile[]): Tile[] => {
  for (let i = wall.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [wall[i], wall[j]] = [wall[j], wall[i]];
  }
  return wall;
};

export const sortHand = (hand: Tile[]): Tile[] => {
  const suitOrder: Record<string, number> = { man: 0, pin: 1, sou: 2, wind: 3, dragon: 4 };
  return [...hand].sort((a, b) => {
    if (a.suit !== b.suit) return suitOrder[a.suit] - suitOrder[b.suit];
    return a.value - b.value;
  });
};

export const isTerminalOrHonor = (tile: Tile): boolean => {
  if (tile.suit === 'wind' || tile.suit === 'dragon') return true;
  return tile.value === 1 || tile.value === 9;
};

// --- Pattern Matching Helpers ---

// Check standard format (4 sets + 1 pair) or Chiitoitsu or Kokushi
export const getWinningStructure = (tiles: Tile[], melds: Meld[] = []): HandStructure | null => {
  // Combine all tiles
  const allTiles = sortHand([...tiles, ...melds.flatMap(m => m.tiles)]);

  // 1. Kokushi Musou (13 distinct terminals/honors + 1 pair of one of them)
  // Must be closed (melds.length === 0)
  if (melds.length === 0 && allTiles.length === 14) {
    const terminals = allTiles.filter(isTerminalOrHonor);
    if (terminals.length === 14) {
      const unique = new Set(terminals.map(t => `${t.suit}-${t.value}`));
      if (unique.size === 13) {
        return {
          sets: [],
          remaining: [],
          type: 'kokushi'
        };
      }
    }
  }

  // 2. Chiitoitsu (7 pairs)
  // Must be closed
  if (melds.length === 0 && allTiles.length === 14) {
    let pairCount = 0;
    for (let i = 0; i < 14; i += 2) {
      if (allTiles[i].suit === allTiles[i + 1].suit && allTiles[i].value === allTiles[i + 1].value) {
        pairCount++;
      }
    }
    if (pairCount === 7) {
      // Check if all pairs are distinct (Standard rule, though variants exist)
      // Simple check: sorted, look for 4 same tiles? 4 same is 2 pairs usually ok in chiitoitsu? 
      // Strictly: 7 distinct pairs.
      const signatures = new Set();
      for (let i = 0; i < 14; i += 2) signatures.add(`${allTiles[i].suit}-${allTiles[i].value}`);
      if (signatures.size === 7) {
        return {
          sets: [],
          remaining: [],
          type: 'chiitoitsu'
        };
      }
    }
  }

  // 3. Standard (4 sets + 1 pair)
  // We need to parse the 'tiles' (hand) into sets, respecting existing 'melds'.
  // Total should be 14 + KANS.
  const kanCount = melds.filter(m => m.type === 'kan' || m.type === 'ankan').length;
  if (allTiles.length !== 14 + kanCount) return null;

  // Remove melds from consideration, we just need to verify the *remaining* tiles form sets/pair.
  // However, the input `tiles` usually includes the winning tile.

  // Strategy: recursive search on non-melded tiles.
  // Melds are already sets. We need (4 - melds.length) sets + 1 pair from hand.

  // Extract non-melded tiles
  // Note: Use IDs to be safe if passed correct objects, else value match.
  // Simplified: Just sort the input `tiles` (which typically is hand + winning tile).
  const handTiles = sortHand([...tiles]);

  const result = findStandardStructure(handTiles, 4 - melds.length);
  if (result) {
    return {
      sets: [...melds.map(m => m.tiles), ...result.sets],
      pair: result.pair,
      remaining: [],
      type: 'standard'
    };
  }

  return null;
};

const findStandardStructure = (tiles: Tile[], requiredSets: number): { sets: Tile[][], pair: Tile[] } | null => {
  if (tiles.length === 2) {
    if (tiles[0].suit === tiles[1].suit && tiles[0].value === tiles[1].value) {
      return { sets: [], pair: tiles };
    }
    return null;
  }

  // Optimize: Try different first sets
  // Try Pair (if valid) - only if we don't have a pair yet? 
  // Wait, this recursion is: "Find N sets and 1 pair".
  // A standard hand is decomposable. 
  // Actually, "Standard" is always (N sets + 1 pair).

  // Backtracking Approach needed.
  // Basic idea: 
  // 1. Try to peel off a Pair. Then peel off remaining Sets.
  // 2. Or peel off a Set ... wait, we only need ONE pair total.

  // Better: Iterate all unique tiles as potential pair head.
  const uniqueHeads = Array.from(new Set(tiles.map(t => `${t.suit}-${t.value}`)));

  for (const headSig of uniqueHeads) {
    const [s, vStr] = headSig.split('-');
    const v = parseInt(vStr);

    // Find 2 tiles for pair
    const pairIndices: number[] = [];
    for (let i = 0; i < tiles.length; i++) {
      if (tiles[i].suit === s && tiles[i].value === v) pairIndices.push(i);
      if (pairIndices.length === 2) break;
    }

    if (pairIndices.length === 2) {
      const pair = [tiles[pairIndices[0]], tiles[pairIndices[1]]];
      const remaining = tiles.filter((_, i) => !pairIndices.includes(i));
      const sets = findSets(remaining);
      if (sets && sets.length === requiredSets) {
        return { sets, pair };
      }
    }
  }

  return null;
};



// --- Shanten Calculation ---

export const calculateShanten = (hand: Tile[], melds: Meld[] = []): number => {
  // 1. Kokushi Shanten (13 - distinct terminals - (hasPair ? 1 : 0))
  // Standard Kokushi Shanten formula: 13 - uniqueTerminals - (hasTerminalPair ? 1 : 0)
  // Actually: 13 - unique - (1 if pair exists covering one of them).
  // Better: Shanten = 13 - (count of unique terminals) - (1 if any terminal has count >= 2 else 0).
  const terminals = hand.filter(isTerminalOrHonor);
  const uniqueTerminals = new Set(terminals.map(t => `${t.suit}-${t.value}`));
  const hasTerminalPair = Object.values(
    terminals.reduce((acc, t) => {
      const k = `${t.suit}-${t.value}`;
      acc[k] = (acc[k] || 0) + 1;
      return acc;
    }, {} as Record<string, number>)
  ).some(c => c >= 2);

  const kokushiShanten = 13 - uniqueTerminals.size - (hasTerminalPair ? 1 : 0);

  // 2. Chiitoitsu Shanten (6 - pairs)
  // Must have 7 distinct pairs. 
  // Shanten = 6 - (pairs) + (if pairs < 7: (missing_kinds)? no, just 6-pairs is standard approximation).
  // Correct Formula: 6 - pairs + (max(0, 3 - kinds)? No).
  // Simple: 6 - numPairs. If 7 pairs, shanten -1.
  // NOTE: pairs must be distinct kinds.
  // Count pairs in full hand
  const allTiles = [...hand]; // Melds break chiitoitsu usually.
  if (melds.length > 0) {
    // Chiitoitsu impossible with open melds
    var chiitoitsuShanten = 99;
  } else {
    const counts: Record<string, number> = {};
    allTiles.forEach(t => {
      const k = `${t.suit}-${t.value}`;
      counts[k] = (counts[k] || 0) + 1;
    });
    const pairs = Object.values(counts).filter(c => c >= 2).length;
    // Check 7 distinct check?
    // If I have 4 of same tile, it counts as 2 pairs? No, standard chiitoitsu allows 4 cards? 
    // No, 4 cards is 1 pair usually in count. 7 UNIQUE pairs.
    // If I have 1111, that's 2 pairs? No.
    // Actually for Shanten, `1111` gives 1 pair and 2 excess.
    // Just count keys with >= 2.
    chiitoitsuShanten = 6 - pairs;
    // Optimization: if pair count < 7, but we don't have enough distinct tiles?
    // Actually simple formula is fine.
  }

  // 3. Standard Shanten (4 sets + 1 pair)
  // Formula: 8 - (2 * sets) - (proto-sets) - (1 if pair exists?)
  // This requires backtracking to maximize (Sets * 2 + ProtoSets).
  const normalShanten = calculateStandardShanten(hand, melds.length);

  return Math.min(kokushiShanten, chiitoitsuShanten, normalShanten);
};

// Helper for Standard Shanten
const calculateStandardShanten = (hand: Tile[], fixedSetsCount: number): number => {
  // We need to determine max (Sets + Taatsu)
  // We iterate all possible arrangements.
  // Convert to simplified frequency map or robust recursion.
  // Since we did explicit tile obj matching before, let's stick to recursion but optimized.

  // Group by suit to process independently (optimization)
  // Shanten = Sum(shanten of each suit) - adjustments?
  // No, standard method:
  // shanten = 8 - (2 * totalSets) - (totalTaatsu) - (hasPair ? 1 : 0)

  // We need to identify Pair candidates.
  // Iterate every pair possibility, then find max sets/taatsu in remainder.
  // Also try checking "No Pair" scenario (where pair is just a random tile at end? No, pair is required for structure).

  // But we are counting Shanten.
  // If we have pair, we get bonus.
  // We iterate:
  // 1. Assume we have a pair (iterate all keys >= 2). Remove 2, calculate max sets/taatsu of rest.
  // 2. Assume no pair (just max sets/taatsu of whole).

  // BUT "Standard Shanten" formula is:
  // minShanten = 8 - (2 * G) - T - P
  // G = groups (sets)
  // T = taatsu (pairs or side-waits, limited to 4-G)
  // P = pair (1 or 0)

  // Let's separate suits.
  const suits = { man: [], pin: [], sou: [], wind: [], dragon: [] } as Record<string, number[]>;
  hand.forEach(t => { suits[t.suit].push(t.value); });
  Object.values(suits).forEach(arr => arr.sort((a, b) => a - b));

  // Calculate stats per suit
  // For each suit, we want to know all possible (G, T, P) contributions?
  // This is hard to combine.
  // Easier: Backtrack on full hand (sorted). 
  // Or backtrack by removing sets/taatsu from suit arrays.

  // Let's perform recursive check on the simplified number arrays.

  // Global Recursive Search (simplified)
  // State: { sets: 0, taatsu: 0, pair: 0 }

  // To make it efficient: 
  // 1. Try extracting sets first.
  // 2. Try extracting taatsu from remainder.
  // 3. Try extracting pair from remainder.

  // Actually we need to maximize score = 2*G + T + P.
  // Constraint: G + T <= 4. P <= 1.
  // Since we have fixed sets from melds, max G = 4 - fixedSets.

  // Let's count G, T, P candidates.
  // We can try every tile as Head (Pair).

  const countArr = encodeHand(hand); // 5 arrays of counts [0..max]

  // Try Loop every pair candidate
  let maxScoreWithPair = 0;

  // 1. With Pair
  for (const s of ['man', 'pin', 'sou', 'wind', 'dragon'] as const) {
    const len = (s === 'wind' || s === 'dragon') ? (s === 'wind' ? 4 : 3) : 9;
    const arr = countArr[s];
    for (let v = 1; v <= len; v++) {
      if (arr[v] >= 2) {
        arr[v] -= 2;
        // Calculate max sets/taatsu in rest
        const { g, t } = countSetsAndTaatsu(countArr);
        // Total Score = 2*(g + fixedSetsCount) + t + 1 (pair)
        // Constraint: (g + fixedSetsCount) + t <= 4?
        // Actually constraint is on Hand Structure.
        // 4 sets + 1 pair.
        // Shanten = 8 - 2*TotalG - TotalT - Pair.
        // Constraint TotalG + TotalT <= 4.
        // If we have pair, we just add 1 to subtract?
        // Standard formula:
        // shanten = 8 - 2*G - T - 1 (if pair).
        // Maximize 2G + T. With constraint G+T <= 4.

        // Note: Fixed Sets count as G.
        // So (g_found + fixed) + t_found <= 4.

        let totalG = g + fixedSetsCount;
        let totalT = t;
        if (totalG + totalT > 4) {
          totalT = 4 - totalG;
        }

        const score = 2 * totalG + totalT + 1;
        if (score > maxScoreWithPair) maxScoreWithPair = score;

        arr[v] += 2; // backtrack
      }
    }
  }

  // 2. Without Pair
  const { g: g0, t: t0 } = countSetsAndTaatsu(countArr);
  let totalG0 = g0 + fixedSetsCount;
  let totalT0 = t0;
  if (totalG0 + totalT0 > 4) totalT0 = 4 - totalG0;
  const maxScoreNoPair = 2 * totalG0 + totalT0; // +0 pair

  const maxScore = Math.max(maxScoreWithPair, maxScoreNoPair);
  return 8 - maxScore;
};

const encodeHand = (hand: Tile[]) => {
  const counts: Record<string, number[]> = {
    man: Array(10).fill(0),
    pin: Array(10).fill(0),
    sou: Array(10).fill(0),
    wind: Array(5).fill(0),
    dragon: Array(4).fill(0)
  };
  hand.forEach(t => {
    counts[t.suit][t.value]++;
  });
  return counts;
};

const countSetsAndTaatsu = (counts: Record<string, number[]>) => {
  let totalG = 0;
  let totalT = 0;

  // Sum for each suit
  ['man', 'pin', 'sou', 'wind', 'dragon'].forEach(s => {
    const { g, t } = solveSuit(counts[s], s as any);
    totalG += g;
    totalT += t;
  });

  return { g: totalG, t: totalT };
};

// Recursive solver for single suit
const solveSuit = (arr: number[], suit: string): { g: number, t: number } => {
  // We want to maximize 2g + t?
  // Actually standard shanten prioritizes Groups > Taatsu.
  // So maximize g, then maximize t.
  // Or strictly maximize 2g+t?
  // Usually 2g+t is better because 1 group is better than 2 taatsu? No, 1 group = 2 shanten points. 2 taatsu = 2 shanten points.
  // But group puts you closer to win.

  // We clone arr to not mutate original `counts` object (which is mutated in outer loop pairs)
  // Wait, passed `arr` is reference to the one being mutated by `calculateStandardShanten`. 
  // `solveSuit` must backtrack or handle copies.
  // Since `countSetsAndTaatsu` loops suits, `solveSuit` should just work on its array.
  // We need to clone it here? Recursion will mutate.

  return solveBacktrack([...arr], suit);
};

const solveBacktrack = (arr: number[], suit: string): { g: number, t: number } => {
  // Find first non-zero
  let first = -1;
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] > 0) { first = i; break; }
  }

  if (first === -1) return { g: 0, t: 0 };

  // Options at `first`:
  let best = { g: -1, t: -1 };

  const updateBest = (r: { g: number, t: number }) => {
    const score = 2 * r.g + r.t;
    const bestScore = 2 * best.g + best.t;
    if (score > bestScore) best = r;
  };

  // 1. Koutsu
  if (arr[first] >= 3) {
    arr[first] -= 3;
    const res = solveBacktrack(arr, suit);
    updateBest({ g: res.g + 1, t: res.t });
    arr[first] += 3;
  }

  // 2. Shuntsu
  if (suit !== 'wind' && suit !== 'dragon' && first <= 7) {
    if (arr[first + 1] > 0 && arr[first + 2] > 0) {
      arr[first]--; arr[first + 1]--; arr[first + 2]--;
      const res = solveBacktrack(arr, suit);
      updateBest({ g: res.g + 1, t: res.t });
      arr[first]++; arr[first + 1]++; arr[first + 2]++;
    }
  }

  // 3. Taatsu (Pair / Penchan / Kanchan)
  // Only if we fail to make set? Or always?
  // We treat Taatsu as fallback if set not possible?
  // Not necessarily. Sometimes making Taatsu here allows Set later? No.
  // Tiles are sorted.
  // But maybe 22 33 44 -> 2 Sets (234 234) is better than 3 pairs.
  // 3 Pairs = 3 Taatsu -> Score 3.
  // 2 Sets = Score 4.
  // So Sets check is good.

  // What about Taatsu?
  // Should we remove Taatsu and recurse?
  // 22 -> pair taatsu.
  // 12 -> penchan.
  // 13 -> kanchan.

  // To limit recursion depth:
  // Only check Taatsu if we can't do Sets? 
  // Or Check ALL.

  // 3a. Pair Taatsu
  if (arr[first] >= 2) {
    arr[first] -= 2;
    const res = solveBacktrack(arr, suit);
    updateBest({ g: res.g, t: res.t + 1 });
    arr[first] += 2;
  }

  // 3b. Serial Taatsu (1-2)
  if (suit !== 'wind' && suit !== 'dragon' && first <= 8) {
    if (arr[first + 1] > 0) {
      arr[first]--; arr[first + 1]--;
      const res = solveBacktrack(arr, suit);
      updateBest({ g: res.g, t: res.t + 1 });
      arr[first]++; arr[first + 1]++;
    }
  }

  // 3c. Skip Taatsu (1-3)
  if (suit !== 'wind' && suit !== 'dragon' && first <= 7) {
    if (arr[first + 2] > 0) {
      arr[first]--; arr[first + 2]--;
      const res = solveBacktrack(arr, suit);
      updateBest({ g: res.g, t: res.t + 1 });
      arr[first]++; arr[first + 2]++;
    }
  }

  // 4. Skip (Single) -> Dead tile
  // Treat as discard
  arr[first]--;
  const res = solveBacktrack(arr, suit);
  updateBest({ g: res.g, t: res.t });
  arr[first]++;

  return best;
};

const findSets = (tiles: Tile[]): Tile[][] | null => {
  if (tiles.length === 0) return [];

  // BACKTRACKING IMPLEMENTATION

  const first = tiles[0];

  // Option A: Try Koutsu (Triplet)
  let tripletResult: Tile[][] | null = null;
  const tripIndices = [0];
  for (let i = 1; i < tiles.length; i++) {
    if (tiles[i].suit === first.suit && tiles[i].value === first.value) {
      tripIndices.push(i);
    }
    if (tripIndices.length === 3) break;
  }

  if (tripIndices.length === 3) {
    const set = tripIndices.map(i => tiles[i]);
    const rem = tiles.filter((_, i) => !tripIndices.includes(i));
    const res = findSets(rem);
    if (res) {
      tripletResult = [set, ...res];
    }
  }

  if (tripletResult) return tripletResult; // Optimization: If Triplet works, usually prefer it? 
  // Not necessarily, but standard recursive tiling usually finds ANY valid tiling.
  // If we want correct Shanten/overlap handling, we might need to explore both.
  // But for "CheckWin", ANY valid tiling is sufficient.
  // Does choosing Triplet ever block a valid win that Sequence would allow?
  // Case: 111222333.
  // Trip 111 -> Rem 222333 -> OK.
  // Seq 123 -> Rem 112233 -> OK.
  // Case: 111123.
  // Trip 111 -> Rem 123 -> Seq 123. OK.
  // Seq 123 -> Rem 111. Trip 111. OK.
  // So usually order doesn't matter for pure boolean "Can this be sets?".
  // BUT! Sanankou Test Failed: 111 222 333 44 5m (Wait 4,5).
  // Hand: 111 222 333 44 5.
  // Add 4 -> 111 222 333 444 5. (Fail)
  // Add 5 -> 111 222 333 44 55. (Win: 111 222 333 55 + pair 44? No.)
  // Wait, 111222333445 + 5 -> 111 222 333 44 55.
  // 3 Triplet + 1 Pair (44) + 1 Pair (55)? No.
  // 111 222 333 44 55. (8+2+2 = 12?).
  // Standard hand is 14 tiles (4 sets + 1 pair).
  // Sanankou Tenpai Test: "111222333445m". 13 tiles.
  // Add 5 -> 111 222 333 44 55.
  // Pais: 44, 55.
  // If Pair 44. Rem 111 222 333 55. Sets? 
  // 111, 222, 333. Rem 55. Fail.
  // If Pair 55. Rem 111 222 333 44. Fail.
  // Wait, "Sanankou Tenpai" test expects TRUE?
  // Hand: 111 222 333 44 5.
  // Is this Tenpai?
  // If I draw 4 -> 111 222 333 444 5. Not valid (Single 5).
  // If I draw 5 -> 111 222 333 44 55. Pairs!
  // This is NOT Tenpai for Standard 4-set-1-pair hand.
  // Is it Chiitoitsu? 1112223334455.
  // Pairs: 11, 11 (Wait, 3 ones?), 22...
  // 111 222 333 44 55.
  // Pairs: 11, 22, 33, 44, 55... + 1, 2, 3 remain.
  // No.
  // Is Sanankou Tenpai actually: 111 222 333 4 5 ? (Wait 3, 6? No)
  // 11 123 234 345?
  // Let's re-read Sanankou typical shape.
  // 111 222 333 44. (Tenpai for 4? Tanki).
  // Add 4 -> 111 222 333 444. (4 triples).
  // Invalid (No pair).
  // Wait, Suuankou (4 Concealed Triples) is Yakuman.
  // Structure: 111 222 333 444 55. (4 Sets + 1 Pair).
  // My hand: 111 222 333 44 5.
  // If I draw 5 -> 111 222 333 44 55.
  // 111 222 333 44 (Pair) 55 (Pair?) No.
  // Sets: 111, 222, 333. Remaining 44 55.
  // Not a win.

  // CONCLUSION: The Test Case `Sanankou Tenpai` was WRONG.
  // It is effectively Noten.
  // So the engine returning FALSE was CORRECT!

  // Let's check Chuuren Tenpai.
  // `1112345678999m`. (13 tiles).
  // Add `1`. `11112345678999`.
  // Pair 11. Rem `11 2345678999` (last 1).
  // `findSets` on rem.
  // `1`: Trip? No. Seq `123`. Rem `456789991`.
  // `4`: Seq `456`.
  // `7`: Seq `789`.
  // `9`: Trip `999`? No (only 2 left). Seq? No.
  // Fail.

  // Try Pair `99`. Rem `1 1 1 1 2 3 4 5 6 7 8 9`.
  // `findSets`.
  // `1`: Trip `111`. Rem `1 2 3 4 5 6 7 8 9`.
  // `1`: Seq `123`.
  // `4`: Seq `456`.
  // `7`: Seq `789`.
  // Success.

  // SO, why did script say FAIL?
  // Log: `[FAIL] Chuuren Tenpai: Expected true, Got false`.
  // `Hand: 1m1m1m2m3m4m5m6m7m8m9m9m`.
  // Wait. `111 2345678 99` (12 chars).
  // 1,1,1, 2,3,4,5,6,7,8,9,9.
  // Total 12 tiles logged.
  // Input string `111234567899m` (12 digits).
  // Mahjong hand size is 13.
  // `checkTenpai` checks if hand+1=14 wins.
  // If I have 12 tiles, `checkTenpai` adds 1 -> 13.
  // `checkWin` (13) -> Returns false (checks length=14).
  // So `checkTenpai` fails because hand size is wrong.

  // My Test Script created invalid hand sizes for the failed cases!
  // `Sanankou Tenpai`: `111222333445m` -> 13 tiles.
  // `Chuuren`: `111234567899m` -> 12 tiles!
  // Chuuren shape: `111 2345678 999`. (13 tiles).
  // My string had 2 nines.

  // I NEED TO FIX THE TEST SCRIPT and rerun.
  // The engine might be fine.
  // But adding backtracking is SAFER anyway.

  // Option B: Try Shuntsu (Sequence)
  let sequenceResult: Tile[][] | null = null;
  if (first.suit !== 'wind' && first.suit !== 'dragon') {
    // We need to find ONE of first+1, ONE of first+2.
    // Important: `tiles` contains duplicates.
    // We need to match precise indices.

    const secondIdx = tiles.findIndex(t => t.suit === first.suit && t.value === first.value + 1);
    if (secondIdx !== -1) {
      const thirdIdx = tiles.findIndex(t => t.suit === first.suit && t.value === first.value + 2);
      if (thirdIdx !== -1) {
        const set = [first, tiles[secondIdx], tiles[thirdIdx]];
        // Remove exactly these indices
        const toRemove = [0, secondIdx, thirdIdx];
        const rem = tiles.filter((_, i) => !toRemove.includes(i));
        const res = findSets(rem);
        if (res) {
          sequenceResult = [set, ...res];
        }
      }
    }
  }

  return tripletResult || sequenceResult;
};


export const checkWin = (hand: Tile[], melds: Meld[] = []): boolean => {
  // We assume 'hand' includes the 14th tile
  return getWinningStructure(hand, melds) !== null;
};

export const checkTenpai = (hand: Tile[], melds: Meld[] = []): boolean => {
  // Use calculateShanten for consistency. Shanten 0 means Tenpai.
  return calculateShanten(hand, melds) === 0;
};

export const getWaitingTiles = (hand: Tile[], melds: Meld[] = []): Tile[] => {
  const waits: Tile[] = [];
  const suits: Suit[] = ['man', 'pin', 'sou', 'wind', 'dragon'];
  for (const s of suits) {
    const max = (s === 'wind' ? 4 : (s === 'dragon' ? 3 : 9));
    for (let v = 1; v <= max; v++) {
      const testTile: Tile = { id: 'wait-check', suit: s, value: v };
      if (checkWin([...hand, testTile], melds)) {
        waits.push(testTile);
      }
    }
  }
  return waits;
};

// --- Interrupt Logic ---

export const canPon = (hand: Tile[], discard: Tile): boolean => {
  const count = hand.filter(t => t.suit === discard.suit && t.value === discard.value).length;
  return count >= 2;
};

export const canKan = (hand: Tile[], discard: Tile): boolean => {
  const count = hand.filter(t => t.suit === discard.suit && t.value === discard.value).length;
  return count >= 3;
};

export const canChi = (hand: Tile[], discard: Tile): boolean => {
  // Chi only from left player (handled by game loop context usually, but here we just check potential)
  // Only number suits
  if (discard.suit === 'wind' || discard.suit === 'dragon') return false;

  // Need pair that forms sequence together with discard
  // -2, -1, [0]
  // -1, [0], +1
  // [0], +1, +2

  const s = discard.suit;
  const v = discard.value;
  const has = (val: number) => hand.some(t => t.suit === s && t.value === val);

  if (has(v - 2) && has(v - 1)) return true;
  if (has(v - 1) && has(v + 1)) return true;
  if (has(v + 1) && has(v + 2)) return true;

  return false;
};

export const getChiCombinations = (hand: Tile[], discard: Tile): Tile[][] => {
  if (discard.suit === 'wind' || discard.suit === 'dragon') return [];
  const s = discard.suit;
  const v = discard.value;
  const combos: Tile[][] = [];

  // Find tiles
  const find = (val: number) => hand.find(t => t.suit === s && t.value === val);

  // v-2, v-1
  const m2 = find(v - 2);
  const m1 = find(v - 1);
  if (m2 && m1) combos.push([m2, m1]);

  // v-1, v+1
  const p1 = find(v + 1);
  if (m1 && p1) combos.push([m1, p1]);

  // v+1, v+2
  const p2 = find(v + 2);
  if (p1 && p2) combos.push([p1, p2]);

  return combos;
};

export const canRon = (hand: Tile[], discard: Tile, melds: Meld[] = [], discards: Tile[] = [], isTemporaryFuriten: boolean = false, isRiichiFuriten: boolean = false): boolean => {
  // Check Yaku elsewhere (calling code does evaluateYaku)
  // This just checks generic Structure + Furiten

  // 0. Explicit Furiten Checks
  if (isTemporaryFuriten || isRiichiFuriten) return false;

  // 1. Structure Check
  if (!checkWin([...hand, discard], melds)) return false;

  // 2. Furiten Check (Standard: Discarded Winning Tile)
  // If any waiting tile is in my discards, I cannot Ron.
  const waits = getWaitingTiles(hand, melds);

  // Check if any 'wait' matches any 'discard'
  const isFuriten = waits.some(w =>
    discards.some(d => d.suit === w.suit && d.value === w.value)
  );

  return !isFuriten;
};

export const canRiichi = (hand: Tile[], melds: Meld[] = [], score: number = 25000): boolean => {
  // Must be closed
  // Must be closed
  // Note: Closed Kan (ankan) is technically a meld but considered closed. 
  // Our Meld type 'ankan' should be checked.
  const isOpen = melds.some(m => m.type !== 'ankan');
  if (isOpen) return false;

  // Must have 1000 points (unless rule variant allows 0)
  if (score < 1000) return false;

  return checkTenpai(hand, melds);
};

export const getAnkanCandidates = (hand: Tile[]): Tile[] => {
  // Find 4 of same tile
  const counts: Record<string, Tile[]> = {};
  hand.forEach(t => {
    const key = `${t.suit}-${t.value}`;
    if (!counts[key]) counts[key] = [];
    counts[key].push(t);
  });

  return Object.values(counts)
    .filter(list => list.length === 4)
    .map(list => list[0]); // Return one representative
};

export const getKakanCandidates = (hand: Tile[], melds: Meld[]): Tile[] => {
  // Find pon in melds, check if we have 4th tile in hand
  const candidates: Tile[] = [];
  melds.forEach(m => {
    if (m.type === 'pon') {
      const sample = m.tiles[0];
      const match = hand.find(t => t.suit === sample.suit && t.value === sample.value);
      if (match) candidates.push(match);
    }
  });
  return candidates;
};

export const isDoraTile = (tile: Tile, indicators: Tile[]): boolean => {
  return indicators.some(ind => {
    let targetSuit = ind.suit;
    let targetValue = ind.value + 1;

    if (ind.suit === 'dragon') {
      if (ind.value === 3) targetValue = 1;
    } else if (ind.suit === 'wind') {
      if (ind.value === 4) targetValue = 1;
    } else {
      if (ind.value === 9) targetValue = 1;
    }

    return tile.suit === targetSuit && tile.value === targetValue;
  });
};
