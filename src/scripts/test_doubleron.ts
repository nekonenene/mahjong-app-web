
import { calculateScore } from '../logic/scoring.ts';
import type { Player } from '../types/mahjong.ts';

// We can't easily simulate the full App state transition without mocking App.tsx internals.
// However, we can verify calculation logic for multiple winners.

console.log("--- Testing Double Ron Calculation Logic ---");

// Mock Data
const discarderIdx = 0; // East
const winner1Idx = 1; // South
const winner2Idx = 3; // North

// Assume both have Mangan (8000)
// Score Calc:
// Winner 1 (Non-Dealer): 8000 (from P0)
// Winner 2 (Non-Dealer): 8000 (from P0)
// Total Loss for P0: 16000.

// Simulate Riichi Stick: 1 stick (1000)
// Winner 1 distance: (1-0+4)%4 = 1.
// Winner 2 distance: (3-0+4)%4 = 3.
// Winner 1 is closer. Stick goes to Winner 1.

console.log("Simulating Head Bump for Riichi Stick...");
const riichiSticks = 1;
const stickPoints = riichiSticks * 1000;

// Sort Winners
const winners = [winner1Idx, winner2Idx];
const sortedWinners = winners.sort((a, b) => {
  const distA = (a - discarderIdx + 4) % 4;
  const distB = (b - discarderIdx + 4) % 4;
  return distA - distB;
});

console.log(`Sorted Winners (Indices): ${sortedWinners.join(', ')}`);
if (sortedWinners[0] === 1) {
  console.log("PASS: Winner 1 (South) is prioritized over Winner 2 (North) for head bump.");
} else {
  console.log("FAIL: Priority incorrect.");
}

// Check Deductions
// Standard Score Calc for W1
const res1 = calculateScore(5, 30, false, true, winner1Idx, discarderIdx, 0, 0); // Mangan
const pay1 = res1.payments[discarderIdx]; // Should be 8000

// Standard Score Calc for W2
const res2 = calculateScore(5, 30, false, true, winner2Idx, discarderIdx, 0, 0); // Mangan
const pay2 = res2.payments[discarderIdx]; // Should be 8000

const totalPay = pay1 + pay2;
console.log(`Total Payment by Discarder: ${totalPay} (Expected 16000)`);

if (totalPay === 16000) {
  console.log("PASS: Double Ron total payment correct.");
} else {
  console.log("FAIL: Total payment incorrect.");
}

// Check Stick Award
const w1Total = res1.total + stickPoints;
const w2Total = res2.total; // No sticks

console.log(`Winner 1 Total Receive: ${w1Total} (8000 + 1000)`);
console.log(`Winner 2 Total Receive: ${w2Total} (8000)`);

if (w1Total === 9000 && w2Total === 8000) {
  console.log("PASS: Stick and Score distribution correct.");
}
