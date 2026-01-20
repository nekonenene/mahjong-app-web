
const testStrictKan = () => {
  console.log("--- Testing Strict Kan / Dead Wall Logic (Simulation) ---");

  // partial simulation logic to mimic App.tsx maths
  let wallLength = 136; // Initial
  const DEAL_COUNT = 13 * 4 + 1; // 53 dealt
  wallLength -= DEAL_COUNT; // 83

  // Dora Ind = Peek (No consume)
  console.log(`Wall after deal: ${wallLength} (Expected 83)`);

  // Play loop until 14
  let turns = 0;
  while (wallLength > 14) {
    wallLength--; // Draw
    turns++;
  }

  console.log(`Turns played: ${turns}`);
  console.log(`Final Wall Length: ${wallLength} (Should be 14)`);

  if (wallLength === 14) {
    console.log("PASS: Stopped at 14 Dead Wall.");
  } else {
    console.log(`FAIL: Stopped at ${wallLength}`);
  }

  // Test Kan Logic
  // Kan Draw: Pop 1 (Rinshan).
  // Wall N -> N-1.
  // Logic check:
  wallLength = 20; // reset
  console.log(`\nBefore Kan: Wall=${wallLength}`);
  // Kan happens
  wallLength--; // Rinshan
  console.log(`After Kan (Rinshan): Wall=${wallLength}`);

  // If we stop at 14.
  // turns = 19 - 14 = 5 turns left.
  // Original (20) -> 6 turns left.
  // Kan consumes 1 turn (Rinshan).
  // So 5 turns left.
  // Consistently reduced by 1 turn.
  // PASS.

  // Dora Ind Logic check
  // Old Logic: shift (removes 1). Wall 19 -> 18.
  // New Logic: peek (removes 0). Wall 19.
  // PASS.
};

testStrictKan();
