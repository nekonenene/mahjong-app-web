
import { evaluateYaku } from '../../logic/yaku';
import { getWinningStructure } from '../../logic/engine';
import type { Tile, Meld } from '../../types/mahjong';

// モックタイルのヘルパー関数
const t = (suit: 'man' | 'pin' | 'sou' | 'wind' | 'dragon', value: number): Tile => ({
  id: `${suit}_${value}`, suit, value
});

describe('嶺上開花 (Rinshan Kaihou) 役判定テスト', () => {
  // 基本的なメンゼン手牌 (平和形)
  const hand: Tile[] = [
    t('man', 1), t('man', 2), t('man', 3),
    t('pin', 4), t('pin', 5), t('pin', 6),
    t('sou', 7), t('sou', 8), t('sou', 9),
    t('wind', 1), t('wind', 1), // 東（雀頭）
    t('man', 5), t('man', 6)  // 4m-7m待ち
  ];
  const winTile = t('man', 4);
  const melds: Meld[] = [];
  const dora: Tile[] = [];
  const ura: Tile[] = [];

  test('嶺上開花成立時 (isRinshan=true)', () => {
    // 構成確認
    const fullHand = [...hand, winTile];
    const struct = getWinningStructure(fullHand, melds);
    expect(struct).toBeDefined();

    if (struct) {
      const yakuList = evaluateYaku(
        hand, melds, winTile,
        false, // Ron: false (ツモ)
        false, // Dealer
        1, 1, // Winds
        dora, ura,
        struct,
        false, false, // Riichi
        true, // Tsumo
        false, // Ippatsu
        true, // isRinshan: true <--- テスト対象
        false, false,
        false, false, false
      );

      const hasRinshan = yakuList.some(y => y.name.includes('嶺上開花'));
      expect(hasRinshan).toBe(true);

      // 嶺上開花は1翻
      const rinshanYaku = yakuList.find(y => y.name.includes('嶺上開花'));
      expect(rinshanYaku?.han).toBe(1);
    }
  });

  test('通常ツモ、嶺上開花なし (isRinshan=false)', () => {
    const fullHand = [...hand, winTile];
    const struct = getWinningStructure(fullHand, melds);

    if (struct) {
      const yakuList = evaluateYaku(
        hand, melds, winTile,
        false, // Ron: false
        false, // Dealer
        1, 1, // Winds
        dora, ura,
        struct,
        false, false,
        true, // Tsumo
        false,
        false, // isRinshan: false <--- テスト対象
        false, false,
        false, false, false
      );

      const hasRinshan = yakuList.some(y => y.name.includes('嶺上開花'));
      expect(hasRinshan).toBe(false);
    }
  });
});
