
import { advanceRound } from '../logic/gameLoop.ts';
import type { GameState, Player } from '../types/mahjong.ts';

// Mock State
const mockPlayer = (id: string, score: number): Player => ({
  id, name: id, hand: [], discards: [], melds: [], isDealer: false,
  score, isRiichi: false, isDoubleRiichi: false, riichiDiscardIndex: null
});

const mockState: GameState = {
  wall: [], players: [
    mockPlayer('p1', 25000),
    mockPlayer('p2', 25000),
    mockPlayer('p3', 25000),
    mockPlayer('p4', 25000)
  ],
  currentPlayerIndex: 0, turnCount: 0, lastDiscardedTile: null, gameStatus: 'playing',
  winner: null, winningHand: null, winningTile: null, yakuResult: null, scoreBreakdown: null, scoreDeltas: null,
  gameMode: 'east', currentRound: 1, roundWind: 'east', honba: 0, riichiSticks: 0, turnState: 'discarding',
  doraIndicators: [], uraDoraIndicators: [], pendingAction: null, lastActionType: 'draw', isDebugMode: false
};

const runTest = () => {
  console.log('--- Testing Bankruptcy (Tobi) Logic ---');

  // Case 1: All Positive - Should NOT end
  const res1 = advanceRound(mockState, { winner: null, isDealerWin: false, isDraw: true, dealerIndex: 0 });
  console.log(`Case 1 (All Positive): ${!res1.shouldEndGame ? 'PASS' : 'FAIL'} (Expected false)`);

  // Case 2: One Negative - Should END
  const negativeState = {
    ...mockState, players: [
      mockPlayer('p1', 25000),
      mockPlayer('p2', -100), // Tobi!
      mockPlayer('p3', 25000),
      mockPlayer('p4', 25000)
    ]
  };
  // Note: advanceRound checks CURRENT state players.

  const res2 = advanceRound(negativeState, { winner: null, isDealerWin: false, isDraw: true, dealerIndex: 0 });
  console.log(`Case 2 (One Negative): ${res2.shouldEndGame ? 'PASS' : 'FAIL'} (Expected true)`);

  // Case 3: Zero Score - Should NOT end (Strict < 0)
  const zeroState = {
    ...mockState, players: [
      mockPlayer('p1', 25000),
      mockPlayer('p2', 0), // Zero
      mockPlayer('p3', 25000),
      mockPlayer('p4', 25000)
    ]
  };

  const res3 = advanceRound(zeroState, { winner: null, isDealerWin: false, isDraw: true, dealerIndex: 0 });
  console.log(`Case 3 (Zero Score): ${!res3.shouldEndGame ? 'PASS' : 'FAIL'} (Expected false)`);

};

runTest();
