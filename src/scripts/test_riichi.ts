
import { canRiichi } from '../logic/engine.ts';
import type { Tile, Meld } from '../types/mahjong.ts';

// Helper to parse hand string (simplified: "1m2m3m")
// Just quick mock tiles
const parseHand = (str: string): Tile[] => {
  const suits = { m: 'man', p: 'pin', s: 'sou', z: 'wind', d: 'dragon' }; // z=wind, d=dragon/honor?
  // Let's use simple format: "1m 1m 123p"
  // Actually regex match: (\d)([a-z])
  const tiles: Tile[] = [];
  let id = 0;

  // Custom parser logic matching usage like "111m222p..."
  // matches 1m, 2p etc.
  const regex = /([1-9]+)([mpsz])/g;
  // Wait, standard wind/dragon notation?
  // 1z=East, 2z=South.. 5z=White?
  // Let's adapt to "111m" -> 1m 1m 1m.

  let match;
  while ((match = regex.exec(str)) !== null) {
    const vals = match[1];
    const suitCode = match[2];
    const suit = suitCode === 'm' ? 'man' : suitCode === 'p' ? 'pin' : suitCode === 's' ? 'sou' : 'wind';
    // Simplified: Just use m/p/s. Treat z as wind (1-4) or dragon (5-7).

    for (const char of vals) {
      let v = parseInt(char);
      let s = suit;
      if (suitCode === 'z') {
        if (v <= 4) { s = 'wind'; }
        else { s = 'dragon'; v -= 4; } // 5->1, 6->2, 7->3
      }
      tiles.push({ id: `t-${id++}`, suit: s as any, value: v });
    }
  }
  return tiles;
};

const runTest = (name: string, handStr: string, melds: Meld[], expected: boolean) => {
  const hand = parseHand(handStr);
  const result = canRiichi(hand, melds, 25000); // Default score OK
  console.log(`[${result === expected ? 'PASS' : 'FAIL'}] ${name}: Expected ${expected}, Got ${result}`);
  if (result !== expected) {
    console.log(`  Hand: ${handStr}`);
    console.log(`  Hand Length: ${hand.length}`);
    console.log(`  Shanten calc check required.`);
  }
};

console.log("--- Testing canRiichi ---");

// 1. Standard Tenpai (13+1 tiles)
// 123m 456m 789m 11p 23p -> Waiting for 1p/4p
// 14 tiles. Discarding 2p or 3p breaks tenpai? No.
// Wait, "11p 23p".
// Sets: 123,456,789. Rem: 11p 23p.
// Pair 11p. Taatsu 23p.
// Shanten of this 14-tile hand?
// 3 Sets, 1 Pair, 1 Taatsu.
// 8 - 6 - 1 - 1 = 0.
// So should be True.
runTest("Standard Tenpai", "123m456m789m11p23p", [], true);

// 2. Noten
// 123m 456m 789m 12p 45p (No pair? or disjoint)
// 14 tiles.
// Sets: 3 sets. Rem: 12p 45p.
// No Pair. Max 3 sets + 2 taatsu.
// Shanten = 8 - 6 - 2 = 0. (Wait, if Shanten 0, it IS Tenpai?)
// If Shanten 0 without a pair -> "Tanki" wait potential?
// Check: 3 sets (9 tiles). Rem 5 tiles. 12 45 8.
// If I discard 8 -> 12 45. (2 Taatsu).
// Waiting for pair?
// Yes, Standard Shanten 0 means Tenpai.
// SO this case might be Tenpai.
// Let's try explicit Noten: 135m ... 
// 111m 222m 333m 4m 6m 8m 9p
// 3 Sets. Rem 4m 6m 8m 9p.
// Taatsu 4-6m (kanchan). 8m, 9p trash.
// 8 - 6 - 1 = 1. (1-Shanten).
runTest("Noten (1-Shanten)", "111m222m333m468m9p", [], false);

// 3. Ankan (Closed Kan)
// Should ALLOW Riichi.
// Hand: 123m 456m 789m 11p + Ankan(2222s) ?
// Wait, Ankan uses 4 tiles but counts as 3 for logic usually? No.
// Ankan is a MELD.
// Hand has 13 (if 1 ankan) + draw?
// Normal: 13 hand + 1 draw = 14.
// With Ankan: Hand has 10 tiles + 1 draw = 11?
// No, Ankan draws replacement.
// So total visible tiles: 4 (ankan) + 11 (hand) = 15.
// `engine.ts` expects `hand` array (11 tiles) + `melds` (1 ankan).
// Structure check needs to handle this. My previous fix handles `14 + kans`.
// 14 + 1 = 15.
// Hand: 123p 456p 789p 11s. (10 + 1 = 11 tiles).
// Meld: Ankan 2222m. (4 tiles).
// Total 15.
// 123p 456p 789p + Pair 11s + Set 2222m.
// Shanten should be 0 (or -1 if complete).
// Wait, "11s" is Pair.
// "123 456 789" Sets.
// "2222" Set.
// 4 Sets + 1 Pair. Complete (-1).
// So this is Tenpai/Win.
// If I break it to make it Tenpai: 
// Hand: 123p 456p 789p 1s 2s. (11 tiles).
// Ankan 2222m.
runTest("Ankan Tenpai", "123p456p789p12s", [{ type: 'ankan', tiles: parseHand("2222m") }], true);

// 4. Open Pon (No Riichi)
// 123p 456p 789p 12s + Pon 222m
// Open Meld -> No Riichi.
runTest("Open Pon (Block Riichi)", "123p456p789p12s", [{ type: 'pon', tiles: parseHand("222m") }], false);

// 5. Score < 1000
const lowScoreHand = parseHand("123m456m789m11p23p");
const lowScoreRes = canRiichi(lowScoreHand, [], 900);
console.log(`[${lowScoreRes === false ? 'PASS' : 'FAIL'}] Low Score: Expected false, Got ${lowScoreRes}`);

// 6. Kanchan (Closed Wait)
// 111m 222m 333m 44p 13s
// Sets: 111,222,333. Pair 44p. Taatsu 13s.
// Shanten 0.
runTest("Kanchan Wait", "111m222m333m44p13s", [], true);

// 7. Penchan (Edge Wait)
// 111m 222m 333m 44p 12s
// Sets: 111,222,333. Pair 44p. Taatsu 12s.
// Shanten 0.
runTest("Penchan Wait", "111m222m333m44p12s", [], true);

// 8. Shanpon (Double Pair Wait)
// 111m 222m 333m 44p 55s
// Sets: 3. Pairs: 44, 55.
// One pair is Head, other is Taatsu.
// Shanten 0.
runTest("Shanpon Wait", "111m222m333m44p55s", [], true);

// 9. Tanki (Single Wait)
// 111m 222m 333m 444p 5s
// Sets: 4. Single 5s.
// No Pair. 4 Sets.
// Shanten 0.
runTest("Tanki Wait", "111m222m333m444p5s", [], true);

// 10. Chiitoitsu Tanki (Seven Pairs Wait)
// 11 22 33 44 55 66 m 1p 2p
// 6 Pairs. 1p 2p.
// Discard 2p -> Wait 1p (Single).
// Shanten of 6 pairs = 0.
runTest("Chiitoitsu Tenpai", "11m22m33m44m55m66m1p2p", [], true);
