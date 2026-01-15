import type { GameState, Player } from '../types/mahjong';

interface RoundResult {
  winner: Player | null; // Null if Draw
  isDealerWin: boolean;
  isDraw: boolean;
  tenpaiList?: boolean[]; // For Draw: which players are tenpai? [p0, p1, p2, p3]
  scoreDelta?: number;    // Points exchanged (total) - just used for checking bankruptcy if needed
}

interface NewRoundState {
  currentRound: number;
  roundWind: 'east' | 'south';
  honba: number;
  riichiSticks: number;
  dealerIndex: number;
  shouldEndGame: boolean;
}

/**
 * Calculates the state for the NEXT hand based on the result of the current hand.
 */
export const advanceRound = (
  currentState: GameState,
  result: RoundResult
): NewRoundState => {
  const { currentRound, roundWind, honba, riichiSticks, players } = currentState;
  const dealerIndex = players.findIndex(p => p.isDealer);

  // Game End Logic Thresholds
  // Game End Logic Thresholds

  let nextRound = currentRound;
  let nextWind = roundWind;
  let nextHonba = honba;
  let nextRiichiSticks = 0; // Usually cleared on win, kept on draw/win?
  // Riichi sticks:
  // - If Ron/Tsumo: Winner takes ALL sticks (including current round's).
  // - If Draw: Sticks carry over to next round.

  let nextDealerIndex = dealerIndex;
  let shouldRenchan = false;

  // 1. Determine Renchan (Dealer continues) or Oya-nagare (Dealer rotates)
  if (result.isDraw) {
    // Ryuukyoku
    // Check if Dealer is Tenpai
    const dealerTenpai = result.tenpaiList ? result.tenpaiList[dealerIndex] : false;

    if (dealerTenpai) {
      shouldRenchan = true;
    } else {
      shouldRenchan = false;
    }

    // On Draw, Riichi sticks remain on table
    // Add current round's new riichi sticks (already expected to be in currentState.riichiSticks)
    nextRiichiSticks = riichiSticks;

    // Honba increments on ANY Draw
    nextHonba = honba + 1;

  } else {
    // Win (Ron/Tsumo)
    if (result.isDealerWin) {
      shouldRenchan = true;
      nextHonba = honba + 1; // Dealer win -> Renchan + 1 Honba
    } else {
      shouldRenchan = false;
      nextHonba = 0; // Dealer lost -> Honba reset (unless special rule? Standard: Reset to 0)
    }

    // Winner takes Riichi sticks. Table clears.
    nextRiichiSticks = 0;
  }

  // 2. Update Round / Wind / Dealer
  if (shouldRenchan) {
    // Same round, Same dealer
    // nextRound, nextWind, nextDealerIndex unchanged
  } else {
    // Rotate Dealer
    nextDealerIndex = (dealerIndex + 1) % 4;
    nextRound = currentRound + 1;

    // Check for Wind Change (East -> South)
    if (nextRound > 4) {
      nextRound = 1;
      if (nextWind === 'east') {
        nextWind = 'south';
      } else {
        // South 4 Ended -> Game Over
        // We handle "Game Over" flag separately
      }
    }
  }

  // 3. Check Game End Conditions
  let shouldEndGame = false;

  // Case A: Wind Loop Completed (South 4 -> West 1)
  if (roundWind === 'south' && !shouldRenchan && currentRound === 4) {
    shouldEndGame = true;
  }

  // Case B: Tonpuusen End (East 4 -> South 1)
  if (currentState.gameMode === 'east' && roundWind === 'east' && !shouldRenchan && currentRound === 4) {
    shouldEndGame = true;
  }

  // Case C: Bankruptcy (Tobu)
  // Check if any player score < 0 (Strict rule: < 0, or <= 0? Usually < 0 is Box)
  // Let's assume < 0 for now.
  // Note: This function doesn't see updated scores if they happen *after* this calc? 
  // It expects `currentState` to have final scores? 
  // Usuallly advanceRound is called AFTER score mechanics updates.
  if (players.some(p => p.score < 0)) {
    shouldEndGame = true;
  }

  return {
    currentRound: nextRound,
    roundWind: nextWind,
    honba: nextHonba,
    riichiSticks: nextRiichiSticks,
    dealerIndex: nextDealerIndex,
    shouldEndGame
  };
};
