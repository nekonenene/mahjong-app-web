
import { evaluateYaku } from '../../logic/yaku';
import type { Tile, HandStructure } from '../../types/mahjong';

// モックタイルのヘルパー関数
const t = (suit: 'man' | 'pin' | 'sou' | 'wind' | 'dragon', value: number): Tile => ({
  id: `${suit}_${value}`, suit, value
});

describe('槍槓 (Chankan) 役判定テスト', () => {

  test('加槓に対するロンで槍槓役が付与されること', () => {
    // 手牌: 12m, 3m(ロン牌), 456m, 789p, 999s, 11p(雀頭)
    // 構成: 123m, 456m, 789p, 999s, 11p
    const hand: Tile[] = [t('man', 1), t('man', 2), t('man', 4), t('man', 5), t('man', 6), t('pin', 1), t('pin', 1), t('sou', 9), t('sou', 9), t('sou', 9), t('pin', 7), t('pin', 8), t('pin', 9)];
    const winTile = t('man', 3);

    const struct: HandStructure = {
      type: 'standard',
      sets: [
        [t('man', 1), t('man', 2), t('man', 3)],
        [t('man', 4), t('man', 5), t('man', 6)],
        [t('pin', 7), t('pin', 8), t('pin', 9)],
        [t('sou', 9), t('sou', 9), t('sou', 9)]
      ],
      pair: [t('pin', 1), t('pin', 1)],
      remaining: []
    };

    const yakuList = evaluateYaku(
      hand,
      [],
      winTile,
      true, // isRon
      false, // isDealer
      1, // Round Wind
      2, // Seat Wind
      [], // Dora
      [], // Ura
      struct,
      false, // Riichi
      false, // Double
      false, // Tsumo
      false, // Ippatsu
      false, // Rinshan
      false, // Haitei
      false, // Houtei
      false, // Tenhou
      false, // Chiihou
      true   // isChankan (これの判定テスト)
    );

    const chankanYaku = yakuList.find(y => y.name === '槍槓 (Chankan)' || y.name === 'Chankan (Robbing the Kan)' || y.name.includes('Chankan'));
    expect(chankanYaku).toBeDefined();
    expect(chankanYaku?.han).toBe(1);
  });
});
