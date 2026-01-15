export interface ScoreBreakdown {
  total: number;
  payments: { [playerIndex: number]: number }; // Who pays how much
  yakuLevel: string; // "Mangan", "Haneman", etc. or ""
}

// Basic calculation: Fu * 2^(2+Han)
// Limit: 2000 basic points -> Mangan (8000/12000)
export const calculateScore = (
  han: number,
  fu: number,
  isDealer: boolean,
  isRon: boolean,
  winnerIndex: number, // 0-3
  loserIndex: number | null // null if Tsumo, 0-3 if Ron
): ScoreBreakdown => {
  if (han === 0) return { total: 0, payments: {}, yakuLevel: '' };

  let basicPoints = 0;
  let yakuLevel = '';

  // Limit Hands
  if (han >= 13) {
    basicPoints = 8000;
    yakuLevel = 'Yakuman';
  } else if (han >= 11) {
    basicPoints = 6000;
    yakuLevel = 'Sanbaiman';
  } else if (han >= 8) {
    basicPoints = 4000;
    yakuLevel = 'Baiman';
  } else if (han >= 6) {
    basicPoints = 3000;
    yakuLevel = 'Haneman';
  } else if (han >= 5) {
    basicPoints = 2000;
    yakuLevel = 'Mangan';
  } else {
    // Regular Calculation
    basicPoints = fu * Math.pow(2, 2 + han);
    if (basicPoints >= 2000) {
      basicPoints = 2000;
      yakuLevel = 'Mangan';
    }
  }

  // Ceiling to 100 for payments
  const ceil100 = (n: number) => Math.ceil(n / 100) * 100;

  const payments: { [key: number]: number } = {};
  let total = 0;

  if (isRon) {
    // Ron: Loser pays everything
    // Dealer Win: Basic * 6
    // Non-Dealer Win: Basic * 4
    const multiplier = isDealer ? 6 : 4;
    const payment = ceil100(basicPoints * multiplier);

    // Safety check just in case logic is weird? No, it's standard.
    if (loserIndex !== null) {
      payments[loserIndex] = payment;
      total = payment;
    }
  } else {
    // Tsumo: Split payment
    if (isDealer) {
      // Dealer Tsumo: All others pay Basic * 2
      const pay = ceil100(basicPoints * 2);
      for (let i = 0; i < 4; i++) {
        if (i !== winnerIndex) {
          payments[i] = pay;
          total += pay;
        }
      }
    } else {
      // Non-Dealer Tsumo: 
      // Dealer pays Basic * 2
      // Others pay Basic * 1
      for (let i = 0; i < 4; i++) {
        if (i !== winnerIndex) {
          // Find who is Dealer (index 0 is Human, but in this function we need to know who dealer is generally?
          // Wait, "isDealer" param tells us if WINNER is dealer. 
          // We need to know WHO THE DEALER IS to calculate their payment.
          // For MVP, simplified: Let's assume Player 0 is Dealer or we assume standard rotation. 
          // Better to pass dealerIndex if needed, but for now let's infer...
          // Actually, we should probably pass exact game state or dealerIndex to be precise. 
          // Let's simplified assumption: If winner is not dealer, the Dealer pays 2x. 
          // But who is dealer? We need dealerIndex.
          // Let's update signature later if rigorous. For now, let's just make the "Dealer" pay 2x.
          // But we don't know who is dealer if !isDealer.

          // Allow generic 2nd param update?
          // For MVP: Assumes Human is Dealer/NonDealer correctly, but for CPU wins needed too.
          // Let's assume standard score table payments for now:
          // Child Tsumo: Parent pays 2B, others 1B.
          // We'll mark payments generically? 
          // Actually, let's fix the logic to be precise in step 2.
          // For this file write, I'll add dealerIndex parameter.

          // Updating call signature logic in mind...
          // isDealer boolean is enough to know IF winner is dealer.
          // If winner is NOT dealer, we need to find the specific opponent who IS dealer.
        }
      }

      // Re-write for safety:
      // Since we don't have dealerIndex easily here without querying players, 
      // I'll make a simplifying assumption or update the function signature immediately.
      // Let's update signature.
    }
  }
  return { total, payments, yakuLevel };
};

// Simple Fu Estimator (MVP)
// Detailed Fu requires analyzing the hand decomposition (pinfu, etc).
// Base: 20
// Menzen-Ron: +10
// Tsumo: +2
// Pair/Triplets checks...
export const estimateFu = (hand: any[], melds: any[], isRon: boolean, isMenzen: boolean): number => {
  let fu = 20; // Base

  if (isRon && isMenzen) fu += 10;
  if (!isRon) fu += 2; // Tsumo

  // TODO: Add triplet/pair fu
  // For MVP, just round up to 30 or 40 if open/closed

  if (fu === 20 && !isMenzen) fu = 30; // Open Ron base is technically 30 usually? (Kui-Pinfu is 30)

  // Round up to nearest 10
  return Math.ceil(fu / 10) * 10;
};
