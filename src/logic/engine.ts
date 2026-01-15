import type { Tile, TileSuit, Meld } from '../types/mahjong';

export const isTerminalOrHonor = (t: Tile) => {
  return t.suit === 'dragon' || t.suit === 'wind' || t.value === 1 || t.value === 9;
};

export const createWall = (): Tile[] => {
  const wall: Tile[] = [];
  const suits: TileSuit[] = ['man', 'pin', 'sou'];

  // 1-9 for each suit, 4 of each
  suits.forEach(suit => {
    for (let value = 1; value <= 9; value++) {
      for (let i = 0; i < 4; i++) {
        wall.push({
          suit,
          value,
          id: `${suit}-${value}-${i}`
        });
      }
    }
  });

  // Winds: East, South, West, North (1-4), 4 of each
  for (let value = 1; value <= 4; value++) {
    for (let i = 0; i < 4; i++) {
      wall.push({
        suit: 'wind',
        value,
        id: `wind-${value}-${i}`
      });
    }
  }

  // Dragons: White, Green, Red (1-3), 4 of each
  for (let value = 1; value <= 3; value++) {
    for (let i = 0; i < 4; i++) {
      wall.push({
        suit: 'dragon',
        value,
        id: `dragon-${value}-${i}`
      });
    }
  }

  return wall;
};

export const shuffleWall = (wall: Tile[]): Tile[] => {
  const shuffled = [...wall];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

export const sortHand = (hand: Tile[]): Tile[] => {
  const suitOrder: Record<string, number> = {
    'man': 0,
    'pin': 1,
    'sou': 2,
    'wind': 3,
    'dragon': 4
  };

  return [...hand].sort((a, b) => {
    if (a.suit !== b.suit) {
      return suitOrder[a.suit] - suitOrder[b.suit];
    }
    return a.value - b.value;
  });
};

export interface HandStructure {
  type: 'standard' | 'chiitoitsu' | 'kokushi'; // Added kokushi for future proofing
  pair: Tile[] | null; // Null for kokushi potentially
  sets: Tile[][];
}

// Full check that returns the structure if valid
export const getWinningStructure = (hand: Tile[]): HandStructure | null => {
  if (hand.length !== 14) return null;
  const sortedHand = sortHand(hand);

  // 1. Check Chiitoitsu (7 Pairs)
  // Must be 7 pairs.
  // Standard rule: 7 DIFFERENT pairs usually? Or just 7 pairs?
  // Most rules allow 4 identical tiles to be 2 pairs? No, usually 4 distinct pairs.
  // But for MVP let's allow "7 pairs" check. Only tricky part is 4 same tiles.
  // We will assume standard: 7 pairs.
  let isChii = true;
  // Simple check: sorted, check i, i+1 equality for 0,2,4,6,8,10,12
  for (let i = 0; i < 14; i += 2) {
    if (sortedHand[i].suit !== sortedHand[i + 1].suit || sortedHand[i].value !== sortedHand[i + 1].value) {
      isChii = false;
      break;
    }
  }
  if (isChii) {
    // Create imaginary sets for Yaku eval?
    // Chiitoitsu doesn't have sets. It uses a special structure.
    // We return empty sets.
    return { type: 'chiitoitsu', pair: null, sets: [] };
  }

  // 2. Check Kokushi Musou (Thirteen Orphans)
  // Must be 13 distinct terminals/honors + 1 pair of one of them.
  // Actually, standard check: 1,9m, 1,9p, 1,9s, E, S, W, N, W, G, R (13 types)
  // And total 14 tiles.
  const uniqueId = new Set(sortedHand.map(t => `${t.suit}-${t.value}`));
  if (uniqueId.size === 13) {
    // Check if all are terminals/honors
    const allTerminals = sortedHand.every(isTerminalOrHonor);
    if (allTerminals) {
      return { type: 'kokushi', pair: null, sets: [] };
    }
  }

  // 3. Standard Check (4 Sets + 1 Pair)
  const findSets = (tiles: Tile[], sets: Tile[][], pair: Tile[] | null): HandStructure | null => {
    if (tiles.length === 0) {
      return (sets.length === 4 && pair) ? { type: 'standard', pair, sets } : null;
    }

    // Try Pair
    if (!pair) {
      for (let i = 0; i < tiles.length - 1; i++) {
        if (tiles[i].suit === tiles[i + 1].suit && tiles[i].value === tiles[i + 1].value) {
          const remaining = [...tiles];
          const p = remaining.splice(i, 2); // Remove pair
          const res = findSets(remaining, sets, p);
          if (res) return res;
        }
      }
    }

    // Try Triplet
    if (tiles.length >= 3) {
      if (tiles[0].suit === tiles[1].suit && tiles[0].suit === tiles[2].suit &&
        tiles[0].value === tiles[1].value && tiles[0].value === tiles[2].value) {
        const remaining = [...tiles];
        const tri = remaining.splice(0, 3);
        const res = findSets(remaining, [...sets, tri], pair);
        if (res) return res;
      }
    }

    // Try Sequence
    if (tiles.length >= 3 && tiles[0].suit !== 'wind' && tiles[0].suit !== 'dragon') {
      const first = tiles[0];
      const secondIdx = tiles.findIndex(t => t.suit === first.suit && t.value === first.value + 1);
      const thirdIdx = tiles.findIndex(t => t.suit === first.suit && t.value === first.value + 2);

      if (secondIdx !== -1 && thirdIdx !== -1) {
        const remaining = [...tiles];
        // Splice order matters: highest index first
        const t3 = remaining.splice(thirdIdx, 1)[0];
        const t2 = remaining.splice(secondIdx, 1)[0];
        const t1 = remaining.splice(0, 1)[0];
        const res = findSets(remaining, [...sets, [t1, t2, t3]], pair);
        if (res) return res;
      }
    }
    return null;
  };

  return findSets(sortedHand, [], null);
};

export const checkWin = (hand: Tile[], melds: Meld[] = []): boolean => {
  const allTiles = [...hand, ...melds.flatMap(m => m.tiles)];
  return getWinningStructure(allTiles) !== null;
};

// Check if a player can Pon (Triplet) off a discarded tile
export const canPon = (hand: Tile[], discard: Tile): boolean => {
  const count = hand.filter(t => t.suit === discard.suit && t.value === discard.value).length;
  return count >= 2;
};

// Check if a player can Kan (Quad) off a discarded tile (Min-Kan)
export const canKan = (hand: Tile[], discard: Tile): boolean => {
  const count = hand.filter(t => t.suit === discard.suit && t.value === discard.value).length;
  return count >= 3;
};

// Find tiles in hand that can form a Closed Quad (Ankan)
export const getAnkanCandidates = (hand: Tile[]): Tile[] => {
  const counts: Record<string, Tile[]> = {};
  hand.forEach(t => {
    const key = `${t.suit}-${t.value}`;
    if (!counts[key]) counts[key] = [];
    counts[key].push(t);
  });

  const candidates: Tile[] = [];
  Object.values(counts).forEach(group => {
    if (group.length === 4) {
      candidates.push(group[0]); // Return one representative
    }
  });
  return candidates;
};

// Find tiles in hand that can be added to an Open Triplet (Kakan)
export const getKakanCandidates = (hand: Tile[], melds: Meld[]): Tile[] => {
  const candidates: Tile[] = [];
  const ponMelds = melds.filter(m => m.type === 'pon');

  ponMelds.forEach(born => {
    // A Pon meld has tiles, usually assuming same suit/value
    // (We assume valid melds here)
    const sample = born.tiles[0];
    // Check if hand has the 4th tile
    const match = hand.find(t => t.suit === sample.suit && t.value === sample.value);
    if (match) {
      candidates.push(match);
    }
  });
  return candidates;
};

// Check if a player can Chi (Sequence) off a discarded tile
// Note: This logic just checks if IT IS POSSIBLE. Enforcing "Left Player Only" happens in the game loop.
export const canChi = (hand: Tile[], discard: Tile): boolean => {
  if (discard.suit === 'wind' || discard.suit === 'dragon') return false;

  // Potential sequences: (N-2, N-1, N), (N-1, N, N+1), (N, N+1, N+2)
  // We need to find if we have the other two parts in hand.
  const v = discard.value;
  const s = discard.suit;

  const has = (val: number) => hand.some(t => t.suit === s && t.value === val);

  // Check N-2, N-1 (e.g. 3,4 waiting for 5)
  if (has(v - 2) && has(v - 1)) return true;
  // Check N-1, N+1 (e.g. 4,6 waiting for 5) -- wait, this is kanchan
  if (has(v - 1) && has(v + 1)) return true;
  // Check N+1, N+2 (e.g. 6,7 waiting for 5)
  if (has(v + 1) && has(v + 2)) return true;

  return false;
};

// Helper to get all tiles that would complete the hand (Wait list)
export const getWaitingTiles = (hand: Tile[], melds: Meld[] = []): Tile[] => {
  // Try adding every possible tile and checkWin
  const suits: TileSuit[] = ['man', 'pin', 'sou'];
  const candidates: Tile[] = [];

  // Numbered suits
  suits.forEach(suit => {
    for (let i = 1; i <= 9; i++) {
      candidates.push({ suit, value: i, id: 'temp' });
    }
  });
  // Winds
  for (let i = 1; i <= 4; i++) candidates.push({ suit: 'wind', value: i, id: 'temp' });
  // Dragons
  for (let i = 1; i <= 3; i++) candidates.push({ suit: 'dragon', value: i, id: 'temp' });

  return candidates.filter(t => checkWin([...hand, t], melds));
};

// Check if a player can Ron (Win) off a discarded tile
export const canRon = (hand: Tile[], discard: Tile, melds: Meld[] = [], ownDiscards: Tile[] = []): boolean => {
  // 1. Basic check: Does this tile complete the hand?
  const newHand = [...hand, discard];
  if (!checkWin(newHand, melds)) return false;

  // 2. Furiten Check: Is the winning tile in my discards?
  // Note: Furiten rule says "If ANY of your waiting tiles are in your discard, you cannot Ron on ANY tile."
  const waitingTiles = getWaitingTiles(hand, melds);

  const isFuriten = waitingTiles.some(waitTile => {
    return ownDiscards.some(discarded =>
      discarded.suit === waitTile.suit && discarded.value === waitTile.value
    );
  });

  return !isFuriten;
};

export const getChiCombinations = (hand: Tile[], discard: Tile): Tile[][] => {
  if (discard.suit === 'wind' || discard.suit === 'dragon') return [];

  const v = discard.value;
  const s = discard.suit;
  const combos: Tile[][] = [];

  const find = (val: number) => hand.find(t => t.suit === s && t.value === val);

  // Check N-2, N-1
  const c1 = find(v - 2);
  const c2 = find(v - 1);
  if (c1 && c2) combos.push([c1, c2]);

  // Check N-1, N+1
  const c3 = find(v - 1);
  const c4 = find(v + 1);
  if (c3 && c4) combos.push([c3, c4]);

  // Check N+1, N+2
  const c5 = find(v + 1);
  const c6 = find(v + 2);
  if (c5 && c6) combos.push([c5, c6]);

  return combos;
};

export const canRiichi = (hand: Tile[], melds: Meld[], score: number): boolean => {
  // 1. Must be Menzen (Closed Hand) - No melds (except Ankan, not implemented yet)
  if (melds.length > 0) return false;

  // 2. Must have >= 1000 points
  if (score < 1000) return false;

  // 3. Must be Tenpai after discarding one tile
  // We check this by removing each tile in hand, checking if the remainder is "Tenpai".
  // "Tenpai" means getWaitingTiles returns > 0.
  // "Tenpai" means getWaitingTiles returns > 0.

  // NOTE: This logic assumes we call this BEFORE discarding.
  // So hand is 14 tiles. We check if removing any 1 tile leaves us with a hand that has a waiter.

  const possibleDiscards = Array.from(new Set(hand.map(t => t.id))); // Unique by ID to avoid redundant checks? Actually we need specific tile. uniqueness is good.

  for (const tileId of possibleDiscards) {
    const tempHand = hand.filter(t => t.id !== tileId);
    // Does this 13-tile hand have a wait?
    if (checkTenpai(tempHand, melds)) return true;
  }

  return false;
};

// Check if a 13-tile hand is Tenpai (1 tile away from win)
export const checkTenpai = (hand: Tile[], melds: Meld[] = []): boolean => {
  // Optimization: Standard Tenpai check tries adding every possible tile.
  const suits: TileSuit[] = ['man', 'pin', 'sou', 'wind', 'dragon'];

  // We iterate all possible tiles
  for (const suit of suits) {
    let maxVal = 9;
    if (suit === 'wind') maxVal = 4;
    if (suit === 'dragon') maxVal = 3;

    for (let v = 1; v <= maxVal; v++) {
      const testTile: Tile = {
        id: 'test', suit, value: v,
        // We don't care about type/dora for checkWin structure
      };

      // If adding this tile makes a win, then it's Tenpai
      const testHand = sortHand([...hand, testTile]);
      if (checkWin(testHand, melds)) return true;
    }
  }
  return false;
};
