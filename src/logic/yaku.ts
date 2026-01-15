import type { Tile, Meld } from '../types/mahjong';
import { isTerminalOrHonor } from './engine';

export interface YakuResult {
  name: string;
  han: number;
}

// Helper for Terminals (1,9)
const isTerminal = (t: Tile) => (t.suit !== 'wind' && t.suit !== 'dragon' && (t.value === 1 || t.value === 9));

export const evaluateYaku = (
  hand: Tile[],
  melds: Meld[],
  _winningTile: Tile,
  _isRon: boolean,
  _isDealer: boolean,
  roundWind: number,
  /* doraIndicators duplicates removed */
  seatWind: number,
  doraIndicators: Tile[],
  structure: any, // HandStructure
  // Situational Flags
  isRiichi: boolean,
  isTsumo: boolean,
  isIppatsu: boolean,
  isRinshan: boolean,
  isHaitei: boolean,
  isHoutei: boolean
): YakuResult[] => {
  const yakuList: YakuResult[] = [];
  const isOpenHand = melds.length > 0;

  // --- 0. Special Hands: Chiitoitsu ---
  if (structure.type === 'chiitoitsu') {
    yakuList.push({ name: 'Chiitoitsu (Seven Pairs)', han: 2 });
  }

  // Combine for global checks
  const allTiles = [...hand, ...melds.flatMap(m => m.tiles)];

  // --- 1. Tanyao (All Simples) ---
  const hasTerminal = allTiles.some(isTerminalOrHonor);
  if (!hasTerminal) {
    yakuList.push({ name: 'Tanyao', han: 1 });
  }

  // --- 2. Honitsu / Chinitsu ---
  const suits = new Set(allTiles.map(t => t.suit));
  const hasHonors = suits.has('wind') || suits.has('dragon');

  // Filter out honors to check main suit safely
  const mainSuits = Array.from(suits).filter(s => s !== 'wind' && s !== 'dragon');

  if (mainSuits.length === 1) {
    if (!hasHonors) {
      yakuList.push({ name: 'Chinitsu', han: isOpenHand ? 5 : 6 });
    } else {
      yakuList.push({ name: 'Honitsu', han: isOpenHand ? 2 : 3 });
    }
  }

  // SKIP standard yaku if Chiitoitsu
  if (structure.type !== 'chiitoitsu') {
    // --- STANDARD YAKU ---
    // 3. Yakuhai
    const allSets = [...structure.sets, ...melds.map((m: any) => m.tiles)];
    allSets.forEach((set: Tile[]) => {
      if (set.length === 3 && set[0].value === set[1].value) { // Triplet
        const t = set[0];
        if (t.suit === 'dragon') {
          if (t.value === 1) yakuList.push({ name: 'Yakuhai (White)', han: 1 });
          if (t.value === 2) yakuList.push({ name: 'Yakuhai (Green)', han: 1 });
          if (t.value === 3) yakuList.push({ name: 'Yakuhai (Red)', han: 1 });
        }
        if (t.suit === 'wind') {
          if (t.value === roundWind) yakuList.push({ name: 'Prevalent Wind', han: 1 });
          if (t.value === seatWind) yakuList.push({ name: 'Seat Wind', han: 1 });
        }
      }
    });

    // 4. Pinfu
    if (!isOpenHand) {
      const sets = structure.sets;
      const pair = structure.pair;
      const isAllSequences = sets.every((s: Tile[]) => s[0].value !== s[1].value);
      if (pair) {
        const pairTile = pair[0];
        let isValuedPair = false;
        // Dragon
        if (pairTile.suit === 'dragon') isValuedPair = true;
        // Winds
        if (pairTile.suit === 'wind') {
          if (pairTile.value === roundWind || pairTile.value === seatWind) isValuedPair = true;
        }

        if (isAllSequences && !isValuedPair) {
          yakuList.push({ name: 'Pinfu', han: 1 });
        }
      }
    }

    // 5. Iipeiko
    if (!isOpenHand) {
      const seqs = structure.sets.filter((s: Tile[]) => s[0].value !== s[1].value);
      const sigs = seqs.map((s: Tile[]) => `${s[0].suit}-${s[0].value}`);
      // Check for dup
      if (sigs.some((sig: string, i: number) => sigs.indexOf(sig) !== i)) {
        yakuList.push({ name: 'Iipeiko', han: 1 });
      }
    }

    // 6. Sanshoku / Itsu
    // Reuse all sets (hand sets + melds) for Sequence checks
    const seqs = [...structure.sets, ...melds.map((m: any) => m.tiles)].filter((s: any) => s[0].value !== s[1].value);
    const heads = seqs.map((s: any) => ({ s: s[0].suit, v: s[0].value }));

    // Sanshoku
    const byVal: any = {};
    heads.forEach((h: any) => {
      if (!byVal[h.v]) byVal[h.v] = new Set();
      byVal[h.v].add(h.s);
    });
    if (Object.values(byVal).some((set: any) => set.has('man') && set.has('pin') && set.has('sou'))) {
      yakuList.push({ name: 'Sanshoku Doujun', han: isOpenHand ? 1 : 2 });
    }

    // Itsu
    ['man', 'pin', 'sou'].forEach(suit => {
      const suitHeads = heads.filter((h: any) => h.s === suit).map((h: any) => h.v);
      if (suitHeads.includes(1) && suitHeads.includes(4) && suitHeads.includes(7)) {
        yakuList.push({ name: 'Itsu', han: isOpenHand ? 1 : 2 });
      }
    });

    // 7. Terminals (Chanta/Junchan/Honroutou/Toitoi)
    const allGroups = [...structure.sets, structure.pair!, ...melds.map((m: any) => m.tiles)];
    // Check every group has at least one terminal/honor
    const everyHasTermHonor = allGroups.every((g: any) => g.some(isTerminalOrHonor));
    // Check every group has at least one terminal (no honors)
    const everyHasTerm = allGroups.every((g: any) => g.some((t: any) => isTerminal(t)));

    const hasSequence = allGroups.some((g: any) => g.length === 3 && g[0].value !== g[1].value);

    if (hasSequence) {
      if (everyHasTerm) yakuList.push({ name: 'Junchan', han: isOpenHand ? 2 : 3 });
      else if (everyHasTermHonor) yakuList.push({ name: 'Chanta', han: isOpenHand ? 1 : 2 });
    } else {
      if (everyHasTerm) yakuList.push({ name: 'Chinroutou', han: 13 });
      else if (everyHasTermHonor) yakuList.push({ name: 'Honroutou', han: 2 });
    }

    // Toitoi
    const trips = [...structure.sets, ...melds.map((m: any) => m.tiles)].filter((g: any) => g[0].value === g[1].value);
    if (trips.length === 4) yakuList.push({ name: 'Toitoi', han: 2 });

    // --- SITUATIONAL YAKU ---
    // Menzen Tsumo (Closed Hand Tsumo)
    if (!isOpenHand && isTsumo) {
      yakuList.push({ name: 'Menzen Tsumo', han: 1 });
    }
  }

  // Riichi / Ippatsu (Can imply Closed Hand but we trust the flag)
  if (isRiichi) {
    yakuList.push({ name: 'Riichi', han: 1 });
    if (isIppatsu) yakuList.push({ name: 'Ippatsu', han: 1 });
    // Double Riichi not tracked yet
  }

  // Haitei / Houtei
  if (isHaitei) yakuList.push({ name: 'Haitei Raoyue', han: 1 });
  if (isHoutei) yakuList.push({ name: 'Houtei Raoyui', han: 1 });

  // Rinshan
  if (isRinshan) yakuList.push({ name: 'Rinshan Kaihou', han: 1 });
  // Chankan (not tracked yet)

  // --- Dora ---
  let doraCount = 0;
  doraIndicators.forEach(ind => {
    let targetSuit = ind.suit;
    let targetValue = ind.value + 1;
    if (ind.suit === 'dragon') { if (ind.value === 3) targetValue = 1; }
    else if (ind.suit === 'wind') { if (ind.value === 4) targetValue = 1; }
    else { if (ind.value === 9) targetValue = 1; }
    doraCount += allTiles.filter(t => t.suit === targetSuit && t.value === targetValue).length;
  });
  if (doraCount > 0) yakuList.push({ name: 'Dora', han: doraCount });

  return yakuList;
};
