
import { evaluateYaku } from '../logic/yaku.ts';
import type { Tile, Meld, HandStructure } from '../types/mahjong.ts';
import { getWinningStructure } from '../logic/engine.ts';

// Mock Tile Helper
const t = (suit: 'man' | 'pin' | 'sou' | 'wind' | 'dragon', value: number, id: string = ''): Tile => ({
  id: id || `${suit}_${value}`,
  suit,
  value
});

// Setup a simple Pinfu hand
const hand: Tile[] = [
  t('man', 1), t('man', 2), t('man', 3),
  t('pin', 4), t('pin', 5), t('pin', 6),
  t('sou', 7), t('sou', 8), t('sou', 9),
  t('wind', 1), t('wind', 1), // East Pair
  t('man', 5), t('man', 6)  // Waiting for 4m or 7m
];
const winTile = t('man', 4); // Completes 456m run

const melds: Meld[] = [];
const doraIndicators: Tile[] = [t('pin', 1)];
const uraDoraIndicators: Tile[] = [t('pin', 2)];

const testIppatsu = () => {
  console.log('--- Testing Ippatsu Yaku ---');

  // Verify Structure first
  const fullHand = [...hand, winTile];
  const struct = getWinningStructure(fullHand, melds);
  if (!struct) {
    console.error('Failed to parse hand structure');
    return;
  }

  // Case 1: Riichi + Ippatsu = True
  const res1 = evaluateYaku(
    hand, melds, winTile,
    true, // Ron
    false, // Dealer
    1, // East Round
    2, // South Seat
    doraIndicators, uraDoraIndicators,
    struct,
    true, // Riichi
    false, // Double Riichi
    false, // Tsumo
    true, // isIppatsu <--- TESTING THIS
    false, false, false, // Rinshan, Haitei, Houtei
    false, false, false // Tenhou, Chiihou, Chankan
  );

  const hasIppatsu1 = res1.some(y => y.name.includes('一発'));
  console.log(`Case 1 (Riichi + Ippatsu): ${hasIppatsu1 ? 'PASS' : 'FAIL'}`);
  if (!hasIppatsu1) console.log('Yaku List:', res1.map(y => y.name));

  // Case 2: Riichi + No Ippatsu
  const res2 = evaluateYaku(
    hand, melds, winTile,
    true, // Ron
    false, // Dealer
    1, // East Round
    2, // South Seat
    doraIndicators, uraDoraIndicators,
    struct,
    true, // Riichi
    false, // Double Riichi
    false, // Tsumo
    false, // isIppatsu <--- FALSE
    false, false, false,
    false, false, false
  );

  const hasIppatsu2 = res2.some(y => y.name.includes('一発'));
  console.log(`Case 2 (Riichi ONLY): ${!hasIppatsu2 ? 'PASS' : 'FAIL'}`);
  if (hasIppatsu2) console.log('Yaku List:', res2.map(y => y.name));
};

testIppatsu();
