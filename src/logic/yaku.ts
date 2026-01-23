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
  uraDoraIndicators: Tile[],
  structure: any, // HandStructure
  // Situational Flags
  isRiichi: boolean,
  isDoubleRiichi: boolean, // Added
  isTsumo: boolean,
  isIppatsu: boolean,
  isRinshan: boolean,
  isHaitei: boolean,
  isHoutei: boolean,
  isTenhou: boolean,
  isChiihou: boolean,
  isChankan: boolean
): YakuResult[] => {
  const yakuList: YakuResult[] = [];
  // Ankan does not open the hand.
  const isOpenHand = melds.some(m => m.type !== 'ankan');

  // --- YAKUMAN CHECKS ---
  const yakumanList: YakuResult[] = [];
  const allTiles = [...hand, ...melds.flatMap(m => m.tiles)];

  // 1. Kokushi Musou
  if (structure.type === 'kokushi') {
    yakumanList.push({ name: '国士無双 (Kokushi Musou)', han: 13 });
  }

  // 2. Daisangen
  const dragonCounts = {
    white: allTiles.filter(t => t.suit === 'dragon' && t.value === 1).length,
    green: allTiles.filter(t => t.suit === 'dragon' && t.value === 2).length,
    red: allTiles.filter(t => t.suit === 'dragon' && t.value === 3).length
  };
  if (dragonCounts.white >= 3 && dragonCounts.green >= 3 && dragonCounts.red >= 3) {
    yakumanList.push({ name: '大三元 (Daisangen)', han: 13 });
  }

  // 3. Four Winds
  const windCounts = {
    east: allTiles.filter(t => t.suit === 'wind' && t.value === 1).length,
    south: allTiles.filter(t => t.suit === 'wind' && t.value === 2).length,
    west: allTiles.filter(t => t.suit === 'wind' && t.value === 3).length,
    north: allTiles.filter(t => t.suit === 'wind' && t.value === 4).length
  };
  const windTriplets = Object.values(windCounts).filter(c => c >= 3).length;
  const windPairs = Object.values(windCounts).filter(c => c === 2).length;

  if (windTriplets === 4) {
    yakumanList.push({ name: '大四喜 (Daisuushii)', han: 13 });
  } else if (windTriplets === 3 && windPairs === 1) {
    yakumanList.push({ name: '小四喜 (Shousuushii)', han: 13 });
  }

  // 4. Tsuuiisou
  if (allTiles.every(t => t.suit === 'wind' || t.suit === 'dragon')) {
    yakumanList.push({ name: '字一色 (Tsuuiisou)', han: 13 });
  }

  // 5. Ryuuiisou
  const isGreen = (t: Tile) => {
    if (t.suit === 'dragon' && t.value === 2) return true;
    if (t.suit === 'sou') return [2, 3, 4, 6, 8].includes(t.value);
    return false;
  };
  if (allTiles.every(isGreen)) {
    yakumanList.push({ name: '緑一色 (Ryuuiisou)', han: 13 });
  }

  // 6. Chinroutou
  const isTerm = (t: Tile) => (t.suit !== 'wind' && t.suit !== 'dragon' && (t.value === 1 || t.value === 9));
  if (allTiles.every(isTerm)) {
    yakumanList.push({ name: '清老頭 (Chinroutou)', han: 13 });
  }

  // 7. Suuankou (Simplified)
  // Must be Standard + Closed + 4 Triplets
  if (structure.type === 'standard' && !isOpenHand) {
    const triplets = structure.sets.filter((s: any) => s[0].value === s[1].value);
    if (triplets.length === 4) {
      if (isTsumo) yakumanList.push({ name: '四暗刻 (Suuankou)', han: 13 });
      // If Ron, strictly it's Sanankou unless Tanki wait. Ignoring for MVP.
    }
  }

  // 8. Chuuren Poutou
  if (!isOpenHand && structure.type === 'standard') {
    const s = allTiles[0].suit;
    if (s !== 'wind' && s !== 'dragon' && allTiles.every(t => t.suit === s)) {
      const counts: number[] = Array(10).fill(0);
      allTiles.forEach(t => counts[t.value]++);
      if (counts[1] >= 3 && counts[9] >= 3 &&
        counts[2] >= 1 && counts[3] >= 1 && counts[4] >= 1 && counts[5] >= 1 &&
        counts[6] >= 1 && counts[7] >= 1 && counts[8] >= 1) {
        yakumanList.push({ name: '九蓮宝燈 (Chuuren Poutou)', han: 13 });
      }
    }
  }

  if (yakumanList.length > 0) return yakumanList;

  // --- 0. Special Hands: Chiitoitsu ---
  if (structure.type === 'chiitoitsu') {
    yakuList.push({ name: '七対子 (Chiitoitsu)', han: 2 });
  }

  // Combine for global checks
  // const allTiles = [...hand, ...melds.flatMap(m => m.tiles)]; // Already declared above


  // --- 1. Tanyao (All Simples) ---
  const hasTerminal = allTiles.some(isTerminalOrHonor);
  if (!hasTerminal) {
    yakuList.push({ name: '断么九 (Tanyao)', han: 1 });
  }

  // --- 2. Honitsu / Chinitsu ---
  const suits = new Set(allTiles.map(t => t.suit));
  const hasHonors = suits.has('wind') || suits.has('dragon');

  // Filter out honors to check main suit safely
  const mainSuits = Array.from(suits).filter(s => s !== 'wind' && s !== 'dragon');

  if (mainSuits.length === 1) {
    if (!hasHonors) {
      yakuList.push({ name: '清一色 (Chinitsu)', han: isOpenHand ? 5 : 6 });
    } else {
      yakuList.push({ name: '混一色 (Honitsu)', han: isOpenHand ? 2 : 3 });
    }
  }

  // SKIP standard yaku if Chiitoitsu
  if (structure.type !== 'chiitoitsu') {
    // --- STANDARD YAKU ---
    // 3. Yakuhai (Standard)
    const allSets = [...structure.sets];
    let dragonTriplets = 0;

    allSets.forEach((set: Tile[]) => {
      // Triplet OR Kan (length 3 or 4). Sequence has length 3 but diff val.
      if (set.length >= 3 && set[0].value === set[1].value) { // Triplet
        const t = set[0];
        if (t.suit === 'dragon') {
          dragonTriplets++;
          if (t.value === 1) yakuList.push({ name: '白 (Haku)', han: 1 });
          if (t.value === 2) yakuList.push({ name: '發 (Hatsu)', han: 1 });
          if (t.value === 3) yakuList.push({ name: '中 (Chun)', han: 1 });
        }
        if (t.suit === 'wind') {
          if (t.value === roundWind) yakuList.push({ name: '場風 (Prevalent Wind)', han: 1 });
          if (t.value === seatWind) yakuList.push({ name: '自風 (Seat Wind)', han: 1 });
        }
      }
    });

    // Shousangen (Little Three Dragons)
    // 2 Dragon Triplets + 1 Dragon Pair
    if (dragonTriplets === 2) {
      const pair = structure.pair;
      if (pair && pair[0].suit === 'dragon') {
        yakuList.push({ name: '小三元 (Shousangen)', han: 2 });
      }
    }

    // 4. Pinfu (Logic unchanged)
    if (!isOpenHand) {
      const sets = structure.sets;
      const pair = structure.pair;
      const isAllSequences = sets.every((s: Tile[]) => s[0].value !== s[1].value);
      if (pair) {
        const pairTile = pair[0];
        let isValuedPair = false;
        if (pairTile.suit === 'dragon') isValuedPair = true;
        if (pairTile.suit === 'wind' && (pairTile.value === roundWind || pairTile.value === seatWind)) isValuedPair = true;

        if (isAllSequences && !isValuedPair) {
          yakuList.push({ name: '平和 (Pinfu)', han: 1 });
        }
      }
    }

    // 5. Iipeiko & Ryanpeiko
    if (!isOpenHand) {
      const seqs = structure.sets.filter((s: Tile[]) => s[0].value !== s[1].value);
      const sigs = seqs.map((s: Tile[]) => `${s[0].suit}-${s[0].value}`);
      // Count occurrences
      const counts: Record<string, number> = {};
      sigs.forEach((s: string) => counts[s] = (counts[s] || 0) + 1);
      const pairs = Object.values(counts).filter(c => c >= 2).length;

      if (pairs === 2) yakuList.push({ name: '二盃口 (Ryanpeiko)', han: 3 });
      else if (pairs === 1) yakuList.push({ name: '一盃口 (Iipeiko)', han: 1 });
    }

    // 6. Sanshoku / Itsu
    // Reuse all sets (hand sets + melds) for Sequence checks
    const seqs = structure.sets.filter((s: any) => s[0].value !== s[1].value);
    const heads = seqs.map((s: any) => ({ s: s[0].suit, v: s[0].value }));

    // Sanshoku
    const byVal: any = {};
    heads.forEach((h: any) => {
      if (!byVal[h.v]) byVal[h.v] = new Set();
      byVal[h.v].add(h.s);
    });
    if (Object.values(byVal).some((set: any) => set.has('man') && set.has('pin') && set.has('sou'))) {
      yakuList.push({ name: '三色同順 (Sanshoku Doujun)', han: isOpenHand ? 1 : 2 });
    }

    // Itsu
    ['man', 'pin', 'sou'].forEach(suit => {
      const suitHeads = heads.filter((h: any) => h.s === suit).map((h: any) => h.v);
      if (suitHeads.includes(1) && suitHeads.includes(4) && suitHeads.includes(7)) {
        yakuList.push({ name: '一気通貫 (Itsu)', han: isOpenHand ? 1 : 2 });
      }
    });

    // 7. Terminals (Chanta/Junchan/Honroutou/Toitoi)
    const allGroups = [...structure.sets, structure.pair!];
    // Check every group has at least one terminal/honor
    const everyHasTermHonor = allGroups.every((g: any) => g.some(isTerminalOrHonor));
    // Check every group has at least one terminal (no honors)
    const everyHasTerm = allGroups.every((g: any) => g.some((t: any) => isTerminal(t)));

    const hasSequence = allGroups.some((g: any) => g.length === 3 && g[0].value !== g[1].value);

    if (hasSequence) {
      if (everyHasTerm) yakuList.push({ name: '純全帯 (Junchan)', han: isOpenHand ? 2 : 3 });
      else if (everyHasTermHonor) yakuList.push({ name: '混全帯 (Chanta)', han: isOpenHand ? 1 : 2 });
    } else {
      if (everyHasTerm) yakuList.push({ name: '清老頭 (Chinroutou)', han: 13 });
      else if (everyHasTermHonor) yakuList.push({ name: '混老頭 (Honroutou)', han: 2 });
    }

    // Toitoi
    const trips = structure.sets.filter((g: any) => g[0].value === g[1].value);
    if (trips.length === 4) yakuList.push({ name: '対々和 (Toitoi)', han: 2 });

    // Sanshoku Doukou (Three Color Triplets)
    const tripletHeads = structure.sets
      .filter((g: any) => g.length >= 3 && g[0].value === g[1].value)
      .map((g: any) => ({ s: g[0].suit, v: g[0].value }));

    const tripsByVal: any = {};
    tripletHeads.forEach((h: any) => {
      if (!tripsByVal[h.v]) tripsByVal[h.v] = new Set();
      tripsByVal[h.v].add(h.s);
    });
    if (Object.values(tripsByVal).some((set: any) => set.has('man') && set.has('pin') && set.has('sou'))) {
      yakuList.push({ name: '三色同刻 (Sanshoku Doukou)', han: 2 });
    }

    // Sankantsu (Three Quads)
    const kans = melds.filter(m => m.type === 'kan' || (m.type as string) === 'ankan').length;
    if (kans === 3) yakuList.push({ name: '三槓子 (Sankantsu)', han: 2 });
    if (kans === 4) yakumanList.push({ name: '四槓子 (Suukantsu)', han: 13 });

    // Sanankou (Three Concealed Triplets)
    const totalTrips = structure.sets.filter((s: any) => s[0].value === s[1].value).length;
    const openTrips = melds.filter(m => m.type === 'pon' || m.type === 'kan').length;
    let concealed = totalTrips - openTrips;
    if (!isTsumo && !_isRon) { /* should not happen */ }
    if (!isTsumo) { // Ron
      // Assume winning tile completes a set, making it open.
      concealed--;
    }
    if (concealed >= 3) yakuList.push({ name: '三暗刻 (Sanankou)', han: 2 });





    // --- SITUATIONAL YAKU ---
    // Menzen Tsumo
    if (!isOpenHand && isTsumo) {
      yakuList.push({ name: '門前清自摸 (Menzen Tsumo)', han: 1 });
    }
  }

  // Riichi / Ippatsu / Double Riichi
  if (isRiichi) {
    if (isDoubleRiichi) yakuList.push({ name: 'ダブル立直 (Double Riichi)', han: 2 });
    else yakuList.push({ name: '立直 (Riichi)', han: 1 });

    if (isIppatsu) yakuList.push({ name: '一発 (Ippatsu)', han: 1 });
  }

  // Haitei / Houtei
  if (isHaitei) yakuList.push({ name: '海底撈月 (Haitei Raoyue)', han: 1 });
  if (isHoutei) yakuList.push({ name: '河底撈魚 (Houtei Raoyui)', han: 1 });

  // Rinshan
  if (isRinshan) yakuList.push({ name: '嶺上開花 (Rinshan Kaihou)', han: 1 });

  // Chankan
  if (isChankan) yakuList.push({ name: '槍槓 (Chankan)', han: 1 });

  // Tenhou / Chiihou (Yakuman)
  if (isTenhou) yakumanList.push({ name: '天和 (Tenhou)', han: 13 });
  if (isChiihou) yakumanList.push({ name: '地和 (Chiihou)', han: 13 });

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
  if (doraCount > 0) yakuList.push({ name: 'ドラ (Dora)', han: doraCount });

  // --- Ura Dora ---
  let uraDoraCount = 0;
  uraDoraIndicators.forEach(ind => {
    let targetSuit = ind.suit;
    let targetValue = ind.value + 1;
    if (ind.suit === 'dragon') { if (ind.value === 3) targetValue = 1; }
    else if (ind.suit === 'wind') { if (ind.value === 4) targetValue = 1; }
    else { if (ind.value === 9) targetValue = 1; }
    uraDoraCount += allTiles.filter(t => t.suit === targetSuit && t.value === targetValue).length;
  });
  if (uraDoraCount > 0) yakuList.push({ name: '裏ドラ (Ura Dora)', han: uraDoraCount });

  // --- Red Dora (Akadora) ---
  const redDoraCount = allTiles.filter(t => t.isRed).length;
  if (redDoraCount > 0) yakuList.push({ name: '赤ドラ (Red Dora)', han: redDoraCount });

  return yakuList;
};
