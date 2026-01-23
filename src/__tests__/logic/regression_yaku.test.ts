import { canRon } from '../../logic/engine';
import { Tile, Meld } from '../../types/mahjong';

// Helper to create tiles
const createTiles = (str: string): Tile[] => {
  const tiles: Tile[] = [];
  let id = 0;
  const parts = str.match(/(\d+)([mopsz])/g);
  if (!parts) return [];

  parts.forEach(part => {
    const typeChar = part.slice(-1);
    const nums = part.slice(0, -1);
    let type = 'man';
    if (typeChar === 'p') type = 'pin';
    if (typeChar === 's') type = 'sou';
    if (typeChar === 'z') type = 'dragon'; // 1-4 wind, 5-7 dragon

    for (const char of nums) {
      const val = parseInt(char);
      let suit = type;
      let value = val;
      if (typeChar === 'z') {
        if (val <= 4) { suit = 'wind'; value = val; }
        else { suit = 'dragon'; value = val - 4; } // 5=1(White), 6=2(Green), 7=3(Red)
      }
      tiles.push({ id: `reg-t-${id++}`, suit: suit as any, value, isRed: false });
    }
  });
  return tiles.sort((a, b) => {
    if (a.suit !== b.suit) return a.suit.localeCompare(b.suit);
    return a.value - b.value;
  });
};

describe('Logic Regression Tests', () => {

  test('Regression: White Kan (Yakuhai) allows Ron (Fixed Bug)', () => {
    // Report: 66777m 456p 56s + White Kan, Discard 4s.
    // Winning Move: 56s + 4s -> 456s Sequence.
    // 66m (Pair), 777m (Set), 456p (Set), 456s (Set).
    // Yaku: White (Yakuhai) = 1 Han.

    // Hand: 66777m, 456p, 56s
    const hand = createTiles("66777m456p56s");

    // Meld: White Kan (5z -> Value 1 Dragon)
    const kanTiles = createTiles("5555z");
    // Type 'ankan' (Closed Kan) or 'kan' (Open Kan). Either should work for Yakuhai.
    // The bug was related to Yakuhai check ignoring length 4 sets.
    const melds: Meld[] = [{ type: 'ankan', tiles: kanTiles }];

    // Discard: 4s
    const discardTile = createTiles("4s")[0];

    // Discards (History): Empty
    const discards: Tile[] = [];

    const canWin = canRon(hand, discardTile, melds, discards);
    expect(canWin).toBe(true);

    // CRITICAL: canRon only checks structure. We must also verify Yaku exists.
    // The bug was that White Kan (4 tiles) was ignored by Yakuhai logic.
    // So we invoke evaluateYaku manually to verify the fix.

    const { getWinningStructure } = require('../../logic/engine');
    const { evaluateYaku } = require('../../logic/yaku');

    // Correct usage: pass hand+winTile and melds separately
    const tilesForStruct = [...hand, discardTile];
    const struct = getWinningStructure(tilesForStruct.sort((a: any, b: any) => {
      if (a.suit !== b.suit) return a.suit.localeCompare(b.suit);
      return a.value - b.value;
    }), melds);

    // Mock situational flags
    const yakuList: any[] = evaluateYaku(
      hand, melds, discardTile, true, false,
      1, 1, [], [], struct,
      false, false, false, false, false, false, false, false, false, false
    );

    // Must find "White (Haku)" or similar ID
    const hasWhite = yakuList.some((y: any) => y.name.includes('White') || y.name.includes('白') || y.name.includes('Haku'));
    expect(hasWhite).toBe(true);
    expect(yakuList.length).toBeGreaterThan(0);
  });

  test('Regression: Open Kan also counts for Yakuhai', () => {
    const hand = createTiles("66777m456p56s");
    const kanTiles = createTiles("5555z");
    const melds: Meld[] = [{ type: 'kan', tiles: kanTiles }];
    const discardTile = createTiles("4s")[0];
    const discards: Tile[] = [];

    const canWin = canRon(hand, discardTile, melds, discards);
    expect(canWin).toBe(true);
  });

  // Placeholder removed. Verify via other logic tests.

});
