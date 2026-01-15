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
          value: i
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
  // Total should be 14.
  if (allTiles.length !== 14) return null;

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

const findSets = (tiles: Tile[]): Tile[][] | null => {
  if (tiles.length === 0) return [];

  const first = tiles[0];

  // Try Koutsu (Triplet)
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
    if (res) return [set, ...res];
  }

  // Try Shuntsu (Sequence) - Only for number suits
  if (first.suit !== 'wind' && first.suit !== 'dragon') {
    const secondIdx = tiles.findIndex(t => t.suit === first.suit && t.value === first.value + 1);
    if (secondIdx !== -1) {
      const thirdIdx = tiles.findIndex(t => t.suit === first.suit && t.value === first.value + 2);
      if (thirdIdx !== -1) {
        const set = [first, tiles[secondIdx], tiles[thirdIdx]];
        // Filter carefully: remove one instance of each
        const toRemove = [0, secondIdx, thirdIdx];
        const rem = tiles.filter((_, i) => !toRemove.includes(i));
        const res = findSets(rem);
        if (res) return [set, ...res];
      }
    }
  }

  return null;
};

export const checkWin = (hand: Tile[], melds: Meld[] = []): boolean => {
  // We assume 'hand' includes the 14th tile
  return getWinningStructure(hand, melds) !== null;
};

export const checkTenpai = (hand: Tile[], melds: Meld[] = []): boolean => {
  // Check if adding any tile makes it a win
  // Hand should have 13 tiles (or less if melds)
  // Total tiles (hand + melds) = 13.
  // Try adding every possible tile.

  // Optimization: Only try adding tiles relevant to hand?
  // Brute force all 34 tiles is fast enough for JS.

  const suits: Suit[] = ['man', 'pin', 'sou', 'wind', 'dragon'];
  for (const s of suits) {
    const max = (s === 'wind' ? 4 : (s === 'dragon' ? 3 : 9));
    for (let v = 1; v <= max; v++) {
      const testTile: Tile = { id: 'test', suit: s, value: v };
      if (checkWin([...hand, testTile], melds)) return true;
    }
  }
  return false;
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

export const canRon = (hand: Tile[], discard: Tile, melds: Meld[] = [], discards: Tile[] = []): boolean => {
  // Check Yaku elsewhere (calling code does evaluateYaku)
  // This just checks generic Structure + Furiten

  // 1. Structure Check
  if (!checkWin([...hand, discard], melds)) return false;

  // 2. Furiten Check
  // If any waiting tile is in my discards, I cannot Ron.
  const waits = getWaitingTiles(hand, melds);

  // Check if any 'wait' matches any 'discard'
  const isFuriten = waits.some(w =>
    discards.some(d => d.suit === w.suit && d.value === w.value)
  );

  return !isFuriten;
};

export const canRiichi = (hand: Tile[], melds: Meld[] = []): boolean => {
  // Must be closed
  if (melds.length > 0) return false; // Note: Closed Kan (ankan) is technically a meld but considered closed. 
  // Our Meld type 'ankan' should be checked.
  const isOpen = melds.some(m => m.type !== 'ankan');
  if (isOpen) return false;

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
