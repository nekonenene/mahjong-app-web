
import { evaluateYaku } from '../logic/yaku.ts';
import type { Tile, Meld } from '../types/mahjong.ts';
import { getWinningStructure } from '../logic/engine.ts';

// Mock Tile Helper
const t = (suit: 'man' | 'pin' | 'sou' | 'wind' | 'dragon', value: number, id: string = ''): Tile => ({
  id: id || `${suit}_${value}`,
  suit,
  value
});

// Setup a simple Pinfu-like hand (Closed)
// 123m, 456p, 789s, 11z, ... wait 4m
const hand: Tile[] = [
  t('man', 1), t('man', 2), t('man', 3),
  t('pin', 4), t('pin', 5), t('pin', 6),
  t('sou', 7), t('sou', 8), t('sou', 9),
  t('wind', 1), t('wind', 1), // Pair
  t('man', 5), t('man', 6)
];
const winTile = t('man', 4);

const melds: Meld[] = []; // Menzen
const dora: Tile[] = [t('pin', 1)];
const ura: Tile[] = [t('pin', 2)];

const testRinshan = () => {
  console.log('--- Testing Rinshan Kaihou Yaku ---');

  // Verify generic structure
  const fullHand = [...hand, winTile];
  const struct = getWinningStructure(fullHand, melds); // 14 tiles
  if (!struct) { console.error('Structure fail'); return; }

  // Case 1: Rinshan = True
  const res1 = evaluateYaku(
    hand, melds, winTile,
    false, // Ron? No, Rinshan is Tsumo
    false, 1, 1,
    dora, ura,
    struct,
    false, false, // Riichi
    true, // isTsumo
    false, // Ippatsu
    true, // isRinshan <--- TEST
    false, false,
    false, false, false
  );

  const hasRinshan1 = res1.some(y => y.name.includes('嶺上開花'));
  console.log(`Case 1 (isRinshan=true): ${hasRinshan1 ? 'PASS' : 'FAIL'}`);
  if (!hasRinshan1) console.log('Yaku:', res1.map(y => y.name));

  // Case 2: Rinshan = False
  const res2 = evaluateYaku(
    hand, melds, winTile,
    false, // Tsumo
    false, 1, 1,
    dora, ura,
    struct,
    false, false,
    true, // isTsumo
    false,
    false, // isRinshan <--- FALSE
    false, false,
    false, false, false
  );
  const hasRinshan2 = res2.some(y => y.name.includes('嶺上開花'));
  console.log(`Case 2 (isRinshan=false): ${!hasRinshan2 ? 'PASS' : 'FAIL'}`);
};

testRinshan();
