
import { canRon, canPon, canChi } from '../logic/engine.ts';
import type { Tile } from '../types/mahjong.ts';

// Mock Tile
const t = (suit: 'man' | 'pin' | 'sou' | 'wind' | 'dragon', value: number): Tile => ({
  id: `${suit}_${value}`, suit, value
});

const testPriority = () => {
  console.log('--- Testing Call Priority Logic (Mock) ---');

  // Scenario 1: Human (P1) Chi vs AI (P2) Pon
  // Discard: 4m
  // Human Hand: 2m, 3m (Can Chi 234)
  // AI Hand: 4m, 4m (Can Pon 444)
  const discard = t('man', 4);
  const humanHand = [t('man', 2), t('man', 3)];
  const aiHand = [t('man', 4), t('man', 4)];

  const hChi = canChi(humanHand, discard);
  const aPon = canPon(aiHand, discard);

  console.log(`Human Can Chi: ${hChi}`);
  console.log(`AI Can Pon: ${aPon}`);

  // In App.tsx logic:
  // pendingCalls = { 0: {canChi: true}, 1: {canPon: true} }
  // resolveAIInterrupts (or update loop) sees both.
  // Priority Check:
  // If Human clicks Chi -> handleNaki('chi', ..., 0)
  // Inside handleNaki:
  // Checks pendingCalls.
  // Sees pendingCalls[1].canPon === true.
  // Pon > Chi.
  // Should REJECT human action.

  // Simulate logic:
  const pendingCalls = {
    0: { canChi: true, canRon: false, canPon: false, canKan: false, actorIndex: 0 },
    1: { canChi: false, canRon: false, canPon: true, canKan: false, actorIndex: 1 }
  };

  const checkPriority = (actorIdx: number, action: string) => {
    if (actorIdx === 0 && action === 'chi') {
      const hasBetterAI = Object.values(pendingCalls).some(c =>
        c.actorIndex !== 0 && (c.canRon || c.canPon || c.canKan)
      );
      return !hasBetterAI; // Return true if allowed
    }
    return true;
  };

  const allowed = checkPriority(0, 'chi');
  console.log(`Scenario 1 (Human Chi vs AI Pon) Allowed? ${allowed ? 'FAIL' : 'PASS'}`);


  // Scenario 2: Human Ron vs AI Pon
  // Discard: 4m
  // Human can Ron. AI can Pon.
  // Human Ron should be ALLOWED.
  const pendingCalls2 = {
    0: { canChi: false, canRon: true, canPon: false, canKan: false, actorIndex: 0 },
    1: { canChi: false, canRon: false, canPon: true, canKan: false, actorIndex: 1 }
  };

  const checkPriority2 = (actorIdx: number, action: string) => {
    if (actorIdx === 0 && action === 'ron') {
      // Ron is top priority, so always allowed unless another Ron?
      // Current logic only blocks Chi if AI can Pon/Ron.
      // Or blocks Pon if AI can Ron.
      const hasBetterAI = Object.values(pendingCalls2).some(c =>
        c.actorIndex !== 0 && c.canRon
      );
      if (action === 'ron') return true; // Ron vs Ron = Double Ron (Both allowed) or Atamahane. 
      // But Ron vs Pon -> Ron allowed.
      return !hasBetterAI;
    }
    return true;
  };

  const allowed2 = checkPriority2(0, 'ron');
  console.log(`Scenario 2 (Human Ron vs AI Pon) Allowed? ${allowed2 ? 'PASS' : 'FAIL'}`);
};

testPriority();
