
import { canRon } from '../logic/engine.ts';
import type { Tile } from '../types/mahjong.ts';

// Mock helpers
const createTile = (suit: 'man' | 'pin' | 'sou' | 'wind' | 'dragon', value: number): Tile => ({
  id: `t-${suit}-${value}`,
  suit,
  value
});

const runTest = () => {
  console.log('--- Testing Furiten Logic ---');

  // 1. Setup Tenpai Hand (Wait for 5m)
  // 456m 456p 456s 11z (Wait 1z?) No, let's make it wait 5m.
  // 45m (wait 3m, 6m).
  const hand: Tile[] = [
    createTile('man', 4), createTile('man', 5),
    createTile('pin', 4), createTile('pin', 5), createTile('pin', 6),
    createTile('sou', 4), createTile('sou', 5), createTile('sou', 6),
    createTile('wind', 1), createTile('wind', 1), createTile('wind', 1),
    createTile('dragon', 1), createTile('dragon', 1)
  ];
  // Wait is 3m, 6m. (45m ryanmen).

  const winningTile = createTile('man', 3);

  // Case 1: No Furiten
  const result1 = canRon(hand, winningTile, [], [], false, false);
  console.log(`Case 1 (Normal): ${result1 ? 'PASS' : 'FAIL'} (Expected true)`);

  // Case 2: Temporary Furiten
  const result2 = canRon(hand, winningTile, [], [], true, false);
  console.log(`Case 2 (Temp Furiten): ${!result2 ? 'PASS' : 'FAIL'} (Expected false)`);

  // Case 3: Riichi Furiten
  const result3 = canRon(hand, winningTile, [], [], false, true);
  console.log(`Case 3 (Riichi Furiten): ${!result3 ? 'PASS' : 'FAIL'} (Expected false)`);

  // Case 4: Standard Discard Furiten (Wait in Discards)
  const discards = [createTile('man', 6)]; // 6m is a waiting tile
  const result4 = canRon(hand, winningTile, [], discards, false, false);
  console.log(`Case 4 (Discard Furiten): ${!result4 ? 'PASS' : 'FAIL'} (Expected false)`);

};

runTest();
