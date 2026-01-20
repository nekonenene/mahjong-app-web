
import { calculateFu } from '../../logic/scoring';
import type { HandStructure, Tile } from '../../types/mahjong';

// モックタイルのヘルパー関数
const t = (suit: 'man' | 'pin' | 'sou' | 'wind' | 'dragon', value: number): Tile => ({
  id: `${suit}_${value}`, suit, value
});

describe('厳密な符計算ロジックのテスト (Strict Fu Logic)', () => {

  test('ケース1: 嵌張 (Kanchan) 待ち (+2符)', () => {
    // 構成: 234m (3m和了), 123p, 789s, 678m, 東東(雀頭)
    // 2-4m待ちで3mをロン。嵌張待ちとして+2符がつくことを確認。
    const struct: HandStructure = {
      type: 'standard',
      sets: [
        [t('man', 2), t('man', 3), t('man', 4)], // 和了面子
        [t('pin', 1), t('pin', 2), t('pin', 3)],
        [t('sou', 7), t('sou', 8), t('sou', 9)],
        [t('man', 6), t('man', 7), t('man', 8)]
      ],
      pair: [t('wind', 1), t('wind', 1)], // 東 (役牌) -> +2符
      remaining: []
    };
    const winTile = t('man', 3);
    const fu = calculateFu(struct, [], winTile, { isRon: true, isMenzen: true, roundWind: 'east', seatWind: 'south' });

    // 期待値: 
    // 副底(20) + 門前加符(10) + 嵌張(2) + 雀頭(2) = 34 -> 切り上げ 40符
    expect(fu).toBe(40);
  });

  test('ケース2: 辺張 (Penchan) 待ち (+2符)', () => {
    // 構成: 123m (3m和了), 123p, 456s, 789s, 99p(雀頭)
    // 1-2m待ちで3mをロン。辺張待ちとして+2符がつくことを確認。
    const struct: HandStructure = {
      type: 'standard',
      sets: [
        [t('man', 1), t('man', 2), t('man', 3)], // 和了面子 (1-2待ちの3)
        [t('pin', 1), t('pin', 2), t('pin', 3)],
        [t('sou', 4), t('sou', 5), t('sou', 6)],
        [t('sou', 7), t('sou', 8), t('sou', 9)]
      ],
      pair: [t('pin', 9), t('pin', 9)], // オタ風 -> 0符
      remaining: []
    };
    const winTile = t('man', 3);
    const fu = calculateFu(struct, [], winTile, { isRon: true, isMenzen: true, roundWind: 'east', seatWind: 'south' });

    // 期待値:
    // 副底(20) + 門前加符(10) + 辺張(2) = 32 -> 切り上げ 40符
    expect(fu).toBe(40);
  });

  test('ケース3: 単騎 (Tanki) 待ち (+2符)', () => {
    // 構成: 123m, 123p, 456s, 789s, 55p(雀頭)
    // 5p単騎待ちでロン。単騎待ちとして+2符がつくことを確認。
    const struct: HandStructure = {
      type: 'standard',
      sets: [
        [t('man', 1), t('man', 2), t('man', 3)],
        [t('pin', 1), t('pin', 2), t('pin', 3)],
        [t('sou', 4), t('sou', 5), t('sou', 6)],
        [t('sou', 7), t('sou', 8), t('sou', 9)]
      ],
      pair: [t('pin', 5), t('pin', 5)], // 和了牌
      remaining: []
    };
    const winTile = t('pin', 5);
    const fu = calculateFu(struct, [], winTile, { isRon: true, isMenzen: true, roundWind: 'east', seatWind: 'south' });

    // 期待値:
    // 副底(20) + 門前加符(10) + 単騎(2) = 32 -> 切り上げ 40符
    expect(fu).toBe(40);
  });

  test('ケース4: 両面 (Ryanmen) 待ち (0符)', () => {
    // 構成: 234m (4m和了), 123p, 456s, 789s, 55p(雀頭)
    // 2-3待ちで4mをロン。両面待ちは符がつかない。
    const struct: HandStructure = {
      type: 'standard',
      sets: [
        [t('man', 2), t('man', 3), t('man', 4)], // 和了面子
        [t('pin', 1), t('pin', 2), t('pin', 3)],
        [t('sou', 4), t('sou', 5), t('sou', 6)],
        [t('sou', 7), t('sou', 8), t('sou', 9)]
      ],
      pair: [t('pin', 5), t('pin', 5)],
      remaining: []
    };
    const winTile = t('man', 4);
    const fu = calculateFu(struct, [], winTile, { isRon: true, isMenzen: true, roundWind: 'east', seatWind: 'south' });

    // 期待値:
    // 副底(20) + 門前加符(10) + 両面(0) = 30 -> 30符
    expect(fu).toBe(30);
  });

  test('ケース5: 平和ツモ (Pinfu Tsumo) (20符)', () => {
    // 平和形のツモ和了。ツモ符(+2)がつかず、20符になる例外ケース。
    const struct: HandStructure = {
      type: 'standard',
      sets: [
        [t('man', 2), t('man', 3), t('man', 4)],
        [t('pin', 1), t('pin', 2), t('pin', 3)],
        [t('sou', 4), t('sou', 5), t('sou', 6)],
        [t('sou', 7), t('sou', 8), t('sou', 9)]
      ],
      pair: [t('pin', 5), t('pin', 5)],
      remaining: []
    };
    const winTile = t('man', 4);
    // isRon: false (和了)
    const fu = calculateFu(struct, [], winTile, { isRon: false, isMenzen: true, roundWind: 'east', seatWind: 'south' });

    // 期待値:
    // 平和ツモの特例 = 20符
    expect(fu).toBe(20);
  });

  test('ケース6: 単騎ツモ (Tanki Tsumo) (30符)', () => {
    // 平和ではない形（単騎待ち）でのツモ和了。
    // 副底(20) + 単騎(2) + ツモ(2) = 24 -> 切り上げ 30符。
    const struct: HandStructure = {
      type: 'standard',
      sets: [
        [t('man', 1), t('man', 2), t('man', 3)],
        [t('pin', 1), t('pin', 2), t('pin', 3)],
        [t('sou', 4), t('sou', 5), t('sou', 6)],
        [t('sou', 7), t('sou', 8), t('sou', 9)]
      ],
      pair: [t('pin', 5), t('pin', 5)],
      remaining: []
    };
    const winTile = t('pin', 5);
    const fu = calculateFu(struct, [], winTile, { isRon: false, isMenzen: true, roundWind: 'east', seatWind: 'south' });

    expect(fu).toBe(30);
  });
});
