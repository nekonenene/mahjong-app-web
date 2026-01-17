
import { calculateScore } from '../logic/scoring.ts';

const runTest = () => {
  console.log('--- Testing Scoring (Honba) Logic ---');

  // 1. Ron (Dealer Win) - 1 Honba
  // 30 Fu, 1 Han (approx 1500 base) -> 1500 (Dealer) = 1500.
  // Actually score calculation:
  // 30 Fu, 1 Han.
  // Basic = 30 * 2^(2+1) = 30 * 8 = 240.
  // Dealer Ron = 6 * 240 = 1440 -> 1500.
  // Honba = 1 -> +300. Total 1800.

  const res1 = calculateScore(1, 30, true, true, 0, 1, 1, 0);
  console.log(`Case 1 (Dealer Ron 30/1, 1 Honba): Total ${res1.total} (Expected 1800)`);
  if (res1.total === 1800) console.log('PASS'); else console.log('FAIL');

  // 2. Tsumo (Non-Dealer Win) - 2 Honba
  // 30 Fu, 1 Han. Basic = 240.
  // Dealer pays 2x = 480 -> 500.
  // Others pay 1x = 240 -> 300.
  // Honba = 2. Everyone pays +200? (100 * 2).
  // Total Pay per person:
  // Dealer: 500 + 200 = 700.
  // Others: 300 + 200 = 500.
  // Total: 700 + 500 + 500 = 1700.
  // Check Total and Payments.

  const res2 = calculateScore(1, 30, false, false, 0, null, 2, 3); // Winner 0, Dealer 3
  console.log(`Case 2 (Non-Dealer Tsumo 30/1, 2 Honba): Total ${res2.total} (Expected 1700)`);
  console.log(`Payments: Dealer(3): ${res2.payments[3]} (Exp 700), Other(1): ${res2.payments[1]} (Exp 500)`);

  if (res2.total === 1700 && res2.payments[3] === 700 && res2.payments[1] === 500) console.log('PASS');
  else console.log('FAIL');

};

runTest();
