
import { evaluateYaku } from '../../logic/yaku';
import { getWinningStructure } from '../../logic/engine';
import type { Tile, Meld } from '../../types/mahjong';

// モックタイルのヘルパー関数
const t = (suit: 'man' | 'pin' | 'sou' | 'wind' | 'dragon', value: number): Tile => ({
  id: `${suit}_${value}`, suit, value
});

describe('一発 (Ippatsu) 役判定テスト', () => {

  // 共通の手牌セットアップ（平和形）
  const hand: Tile[] = [
    t('man', 1), t('man', 2), t('man', 3),
    t('pin', 4), t('pin', 5), t('pin', 6),
    t('sou', 7), t('sou', 8), t('sou', 9),
    t('wind', 1), t('wind', 1), // 東 (雀頭)
    t('man', 5), t('man', 6)  // 4m-7m待ち
  ];
  const winTile = t('man', 4); // 4m和了
  const melds: Meld[] = [];
  const doraIndicators: Tile[] = [];
  const uraDoraIndicators: Tile[] = [];

  test('リーチ一発成立時 (isIppatsu=true)', () => {
    const fullHand = [...hand, winTile];
    const struct = getWinningStructure(fullHand, melds);

    // 構造解析失敗時はスキップ（テスト不備）
    expect(struct).toBeDefined();

    if (struct) {
      const yakuList = evaluateYaku(
        hand, melds, winTile,
        true, // isRon
        false, // isDealer
        1, 1, // Winds
        doraIndicators, uraDoraIndicators,
        struct,
        true, // isRiichi
        false, // isDoubleRiichi
        false, // isTsumo
        true, // isIppatsu <--- TEST TARGET
        false, false, false, // Rinshan, Haitei, Houtei
        false, false, false // Tenhou, Chiihou, Chankan
      );

      const hasIppatsu = yakuList.some(y => y.name.includes('一発'));
      expect(hasIppatsu).toBe(true);
    }
  });

  test('リーチのみ、一発なし (isIppatsu=false)', () => {
    const fullHand = [...hand, winTile];
    const struct = getWinningStructure(fullHand, melds);
    expect(struct).toBeDefined();

    if (struct) {
      const yakuList = evaluateYaku(
        hand, melds, winTile,
        true, // isRon
        false, // isDealer
        1, 1, // Winds
        doraIndicators, uraDoraIndicators,
        struct,
        true, // isRiichi
        false, // isDoubleRiichi
        false, // isTsumo
        false, // isIppatsu <--- FALSE
        false, false, false,
        false, false, false
      );

      const hasIppatsu = yakuList.some(y => y.name.includes('一発'));
      expect(hasIppatsu).toBe(false);
    }
  });
});
