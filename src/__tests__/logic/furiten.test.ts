
import { canRon } from '../../logic/engine';
import type { Tile } from '../../types/mahjong';

// ヘルパー: タイル作成
const createTile = (suit: 'man' | 'pin' | 'sou' | 'wind' | 'dragon', value: number): Tile => ({
  id: `t-${suit}-${value}`, suit, value
});

describe('フリテン (Furiten) 判定ロジック', () => {
  // テンパイ手牌 (45m待ち)
  // 45m 456p 456s 11z
  const hand: Tile[] = [
    createTile('man', 4), createTile('man', 5),
    createTile('pin', 4), createTile('pin', 5), createTile('pin', 6),
    createTile('sou', 4), createTile('sou', 5), createTile('sou', 6),
    createTile('wind', 1), createTile('wind', 1), createTile('wind', 1),
    createTile('dragon', 1), createTile('dragon', 1)
  ];
  const winTile = createTile('man', 3); // 3-6待ちの3

  test('通常ロン（フリテンなし）', () => {
    const result = canRon(hand, winTile, [], [], false, false);
    expect(result).toBe(true);
  });

  test('同巡フリテン (Temporary Furiten)', () => {
    // isTemporaryFuriten = true
    const result = canRon(hand, winTile, [], [], true, false);
    expect(result).toBe(false);
  });

  test('リーチ後フリテン (Riichi Furiten)', () => {
    // isRiichiFuriten = true
    const result = canRon(hand, winTile, [], [], false, true);
    expect(result).toBe(false);
  });

  test('捨て牌フリテン (Discard Furiten)', () => {
    // 自分の捨て牌に待ち牌(6m)がある場合
    const discards = [createTile('man', 6)];
    const result = canRon(hand, winTile, [], discards, false, false);
    expect(result).toBe(false);
  });
});
