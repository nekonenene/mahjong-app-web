import type { Tile, TileSuit } from '../types/mahjong';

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

export const checkWin = (hand: Tile[]): boolean => {
  if (hand.length !== 14) return false;

  const sortedHand = sortHand(hand);

  // Recursive backtracking to find 4 sets + 1 pair
  const findSets = (tiles: Tile[], setsFound: number, pairFound: boolean): boolean => {
    if (tiles.length === 0) return setsFound === 4 && pairFound;

    // Try to find a pair if we haven't yet
    if (!pairFound) {
      for (let i = 0; i < tiles.length - 1; i++) {
        if (tiles[i].suit === tiles[i + 1].suit && tiles[i].value === tiles[i + 1].value) {
          const remaining = [...tiles];
          remaining.splice(i, 2);
          if (findSets(remaining, setsFound, true)) return true;
        }
      }
    }

    // Try to find a Triplet (Pon)
    if (tiles.length >= 3) {
      if (tiles[0].suit === tiles[1].suit && tiles[0].suit === tiles[2].suit &&
        tiles[0].value === tiles[1].value && tiles[0].value === tiles[2].value) {
        const remaining = [...tiles];
        remaining.splice(0, 3);
        if (findSets(remaining, setsFound + 1, pairFound)) return true;
      }
    }

    // Try to find a Sequence (Chi) - only for numbered suits (not winds/dragons)
    // Simplified check: assumes sorted tiles
    if (tiles.length >= 3 && tiles[0].suit !== 'wind' && tiles[0].suit !== 'dragon') {
      const first = tiles[0];
      const secondIdx = tiles.findIndex(t => t.suit === first.suit && t.value === first.value + 1);
      const thirdIdx = tiles.findIndex(t => t.suit === first.suit && t.value === first.value + 2);

      if (secondIdx !== -1 && thirdIdx !== -1) {
        const remaining = [...tiles];
        // Remove strictly by index, highest first to avoid shifting
        // Note: thirdIdx > secondIdx > 0 is guaranteed by findIndex logic on sorted/distinct-ish search
        // But indices change after splice, so remove decreasingly or by Id
        const t3 = remaining[thirdIdx];
        const t2 = remaining[secondIdx];
        const t1 = remaining[0];

        // Actually safer to filter by ID since we know exactly which tiles we picked? 
        // No, multiple identical tiles might exist. We must remove specific instances.
        // Let's modify remaining array carefully.
        remaining.splice(thirdIdx, 1);
        remaining.splice(secondIdx, 1);
        remaining.splice(0, 1);

        if (findSets(remaining, setsFound + 1, pairFound)) return true;
      }
    }

    return false;
  };

  return findSets(sortedHand, 0, false);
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

// Check if a player can Ron (Win) off a discarded tile
export const canRon = (hand: Tile[], discard: Tile): boolean => {
  // Add discard to hand and check win
  const newHand = [...hand, discard];
  return checkWin(newHand);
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
