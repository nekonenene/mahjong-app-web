import { Tile, TileSuit } from '../types/mahjong';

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
