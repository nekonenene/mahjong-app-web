
import { calculateFu } from '../logic/scoring.ts';
import type { HandStructure, Tile, Meld } from '../types/mahjong.ts';

// Mock Tile Helper
const t = (suit: 'man' | 'pin' | 'sou' | 'wind' | 'dragon', value: number): Tile => ({
  id: `${suit}_${value}`, suit, value
});

const runTest = () => {
  console.log("--- Testing Strict Fu Calculation ---");

  // Case 1: Kanchan (2-4 waiting on 3)
  // Structure: 123m, 234p, 789s, 234m (Winning on 3m in 234m sequence), [EE] pair.
  // Actually simplicity: 234m winning on 3m. Kanchan?
  // Wait logic: 3 is middle. 
  // Hand: 2m, 4m. Win 3m. Struct: 234m.
  console.log("Case 1: Kanchan (+2 Fu)");
  const struct1: HandStructure = {
    type: 'standard',
    sets: [
      [t('man', 2), t('man', 3), t('man', 4)], // Winning set
      [t('pin', 1), t('pin', 2), t('pin', 3)],
      [t('sou', 7), t('sou', 8), t('sou', 9)],
      [t('man', 6), t('man', 7), t('man', 8)]
    ],
    pair: [t('wind', 1), t('wind', 1)], // East
    remaining: []
  };
  const winTile1 = t('man', 3);
  const fu1 = calculateFu(struct1, [], winTile1, { isRon: true, isMenzen: true, roundWind: 'east', seatWind: 'south' });
  // Expect: Base(20) + MenzenRon(10) + Kanchan(2) = 32 -> 40.
  // Wait, pair is East (Round Wind) -> +2 Pair Fu? 
  // Round Wind = East. Pair = East. Yes +2 Pair Fu.
  // Total: 20 + 10 + 2(Kanchan) + 2(Pair) = 34 -> 40.
  console.log(`Fu Result: ${fu1} (Expected 40)`);

  // Case 2: Penchan (1-2 waiting on 3)
  console.log("\nCase 2: Penchan (+2 Fu)");
  const struct2: HandStructure = {
    type: 'standard',
    sets: [
      [t('man', 1), t('man', 2), t('man', 3)], // Winning set. Win on 3.
      [t('pin', 1), t('pin', 2), t('pin', 3)],
      [t('sou', 4), t('sou', 5), t('sou', 6)],
      [t('sou', 7), t('sou', 8), t('sou', 9)]
    ],
    pair: [t('pin', 9), t('pin', 9)], // No Fu
    remaining: []
  };
  const winTile2 = t('man', 3); // 3 in 1-2-3 -> Penchan
  const fu2 = calculateFu(struct2, [], winTile2, { isRon: true, isMenzen: true, roundWind: 'east', seatWind: 'south' });
  // Expect: 20 + 10(Ron) + 2(Penchan) = 32 -> 40.
  console.log(`Fu Result: ${fu2} (Expected 40)`);

  // Case 3: Tanki (Pair Wait)
  console.log("\nCase 3: Tanki (+2 Fu)");
  const struct3: HandStructure = {
    type: 'standard',
    sets: [
      [t('man', 1), t('man', 2), t('man', 3)],
      [t('pin', 1), t('pin', 2), t('pin', 3)],
      [t('sou', 4), t('sou', 5), t('sou', 6)],
      [t('sou', 7), t('sou', 8), t('sou', 9)]
    ],
    pair: [t('pin', 5), t('pin', 5)], // Win on 5p
    remaining: []
  };
  const winTile3 = t('pin', 5);
  const fu3 = calculateFu(struct3, [], winTile3, { isRon: true, isMenzen: true, roundWind: 'east', seatWind: 'south' });
  // Expect: 20 + 10 + 2(Tanki) = 32 -> 40.
  console.log(`Fu Result: ${fu3} (Expected 40)`);

  // Case 4: Ryanmen (2-3 waiting on 1 or 4) win on 4
  console.log("\nCase 4: Ryanmen (0 Fu)");
  const struct4: HandStructure = {
    type: 'standard',
    sets: [
      [t('man', 2), t('man', 3), t('man', 4)], // Win on 4
      [t('pin', 1), t('pin', 2), t('pin', 3)],
      [t('sou', 4), t('sou', 5), t('sou', 6)],
      [t('sou', 7), t('sou', 8), t('sou', 9)]
    ],
    pair: [t('pin', 5), t('pin', 5)],
    remaining: []
  };
  const winTile4 = t('man', 4); // 4 in 2-3-4. min=2. 4 != 2+1(3). 4!=3(if min=1). 4!=7. => Ryanmen.
  const fu4 = calculateFu(struct4, [], winTile4, { isRon: true, isMenzen: true, roundWind: 'east', seatWind: 'south' });
  // Expect: 20 + 10 + 0 = 30 -> 30.
  console.log(`Fu Result: ${fu4} (Expected 30)`);

  // Case 5: Pinfu Tsumo (20 Fu)
  console.log("\nCase 5: Pinfu Tsumo (20 Fu)");
  // Ryanmen hand + Tsumo.
  // Same struct as Case 4.
  const fu5 = calculateFu(struct4, [], winTile4, { isRon: false, isMenzen: true, roundWind: 'east', seatWind: 'south' });
  // Expect: 20 + 0 (Tsumo exception) = 20 -> 20.
  console.log(`Fu Result: ${fu5} (Expected 20)`);

  // Case 6: Non-Pinfu Tsumo (e.g. Tanki) -> Base + 2(Tanki) + 2(Tsumo) = 24 -> 30.
  console.log("\nCase 6: Tanki Tsumo (30 Fu)");
  const fu6 = calculateFu(struct3, [], winTile3, { isRon: false, isMenzen: true, roundWind: 'east', seatWind: 'south' });
  // Expect: 20 + 2(Tanki) + 2(Tsumo) = 24 -> 30.
  console.log(`Fu Result: ${fu6} (Expected 30)`);
};

runTest();
