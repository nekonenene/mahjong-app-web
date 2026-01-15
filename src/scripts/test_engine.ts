
import { checkTenpai, sortHand, getWinningStructure } from '../logic/engine';
import { Tile } from '../types/mahjong';

// Helper to create hand from string e.g. "123m456p..."
const createHand = (str: string): Tile[] => {
  const tiles: Tile[] = [];
  let currentType = 'man';
  // Parser: Iterate numbers, when letter found, apply to preceding numbers.
  // actually, classic compact format: 123m456p

  // Regex based parser
  const parts = str.match(/(\d+[mopsz])/g);
  if (!parts) return [];

  // m=man, p=pin, s=sou, z=honor (1-4 wind, 5-7 dragon)
  // mapping z: 1=E, 2=S, 3=W, 4=N, 5=W(h), 6=G, 7=R

  let idCounter = 0;

  parts.forEach(part => {
    const typeChar = part.slice(-1);
    const nums = part.slice(0, -1);

    let type = 'man';
    if (typeChar === 'p') type = 'pin';
    if (typeChar === 's') type = 'sou';
    if (typeChar === 'z') type = 'honor'; // Special handling

    for (const ch of nums) {
      const val = parseInt(ch);
      let suit = type;
      let value = val;

      if (type === 'honor') {
        if (val <= 4) {
          suit = 'wind';
          value = val;
        } else {
          suit = 'dragon';
          value = val - 4;
        }
      }

      tiles.push({
        id: `test-${idCounter++}`,
        suit: suit as any,
        value
      });
    }
  });

  return sortHand(tiles);
};

const runTest = (name: string, handStr: string, expectedTenpai: boolean) => {
  const hand = createHand(handStr);
  const isTenpai = checkTenpai(hand);
  const result = isTenpai === expectedTenpai ? "PASS" : "FAIL";
  console.log(`[${result}] ${name}: Expected ${expectedTenpai}, Got ${isTenpai}`);
  if (result === "FAIL") {
    console.log("  Hand:", hand.map(t => `${t.value}${t.suit[0]}`).join(''));
    // Debug winning structure by trying to add tiles?
    // Since we don't know exactly what failed, we can try adding all tiles and see if ANY win works.
    // If Should be Tenpai (True), but got False -> checkWin never returned true.
  }
};

console.log("Running Engine Tests...");

// 1. Simple Pinfu Tenpai
// 123m 456m 789m 11p 23p (Waiting 1p, 4p)
runTest("Simple Pinfu Tenpai", "123456789m11p23p", true);

// 2. Noten (1-shanten)
// 123m 456m 789m 12p 58s
runTest("Simple Noten", "123456789m12p58s", false);

// 3. Chiitoitsu Tenpai
// 11 22 33 44 55 66 7m (Wait 7m)
runTest("Chiitoitsu Tenpai", "1122334455667m", true);

// 4. Kokushi Tenpai
// 19m 19p 19s 1234567z (Wait duplicates) - 13 tiles
runTest("Kokushi 13-w Tenpai", "19m19p19s1234567z", true); // Actually wait, 13-wait is Tenpai. (Has 1 of each).
// Standard Kokushi: 19m19p19s1234567z + 1m -> Pair 1m. Win.

// 5. Ryanpeiko Shape (Tenpai)
// 112233m 112233p 5p (Wait 5p)
runTest("Ryanpeiko Tenpai", "112233m112233p5p", true);

// 6. Sanankou shape (Actual Tenpai for Suukantsu/Sanankou?)
// 111 222 333 44 55m -> (13 tiles).
// Wait 4, 5 for Shanpon.
// If draw 4 -> 111 222 333 444 55. (4 Sets + 1 Pair 55). WIN.
// If draw 5 -> 111 222 333 44 555. (4 Sets + 1 Pair 44). WIN.
runTest("Sanankou Shanpon Tenpai", "1112223334455m", true);

// 8. Churen-like
// 111 2345678 999 m (13 tiles).
runTest("Chuuren Tenpai", "1112345678999m", true);

// 9. Edge case from thought process: 22234
// 22234m 111p 111s 11z
runTest("Overlap 22234", "22234m111p111s11z", true);
