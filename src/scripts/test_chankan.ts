
import { evaluateYaku } from '../logic/yaku.ts';
import type { Tile, Meld, HandStructure } from '../types/mahjong.ts';

// Mock Tile
const t = (suit: 'man' | 'pin' | 'sou' | 'wind' | 'dragon', value: number): Tile => ({
  id: `${suit}_${value}`, suit, value
});

const testChankan = () => {
  console.log('--- Testing Chankan Yaku Logic ---');

  // Setup: Hand is Tenpai for 3m. 
  // Structure: 12m + (3m) -> Sequence.
  // Situation: Ron on 3m. Chankan = true.

  const hand: Tile[] = [t('man', 1), t('man', 2), t('man', 4), t('man', 5), t('man', 6), t('pin', 1), t('pin', 1), t('sou', 9), t('sou', 9), t('sou', 9)];
  const winTile = t('man', 3);
  const melds: Meld[] = [];
  // 1-2-3, 4-5-6, 1-1 (Pair), 9-9-9. 12 tiles + win = 13?
  // 3+3+3+2 = 11. 14 tiles needed?
  // 123, 456, 11, 999. = 3+3+2+3 = 11.
  // Add 789p.
  hand.push(t('pin', 7), t('pin', 8), t('pin', 9)); // 3 more. Total 13 in hand. + Win = 14.

  const struct: HandStructure = {
    type: 'standard',
    sets: [
      [t('man', 1), t('man', 2), t('man', 3)],
      [t('man', 4), t('man', 5), t('man', 6)],
      [t('pin', 7), t('pin', 8), t('pin', 9)],
      [t('sou', 9), t('sou', 9), t('sou', 9)]
    ],
    pair: [t('pin', 1), t('pin', 1)],
    remaining: []
  };

  // Evaluate Yaku with isChankan=true
  const yakuList = evaluateYaku(
    hand,
    melds,
    winTile,
    true, // isRon
    false, // isDealer
    1, // Round Wind (East)
    2, // Seat Wind (South)
    [], // Dora Ind
    [], // Ura Ind
    struct,
    false, // Riichi
    false, // Double
    false, // Tsumo
    false, // Ippatsu
    false, // Rinshan
    false, // Haitei
    false, // Houtei
    false, // Tenhou
    false, // Chiihou
    true   // isChankan (TARGET)
  );

  console.log('Detected Yaku:', yakuList.map(y => y.name));

  const hasChankan = yakuList.some(y => y.name === 'Chankan (Robbing the Kan)'); // Name might differ slightly in yaku.ts, checking Logic
  // Actually yaku.ts usually uses Japanese or English. Let's assume 'Chankan'.

  if (hasChankan) {
    console.log('PASS: Chankan detected.');
  } else {
    console.log('FAIL: Chankan NOT detected.');
  }
};

testChankan();
