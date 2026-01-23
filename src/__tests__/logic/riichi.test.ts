import { canRiichi } from '../../logic/engine';
import type { Tile, Meld } from '../../types/mahjong';

// 手牌作成ヘルパー (例: "123m456p...")
const createHand = (str: string): Tile[] => {
  const tiles: Tile[] = [];
  let id = 0;
  // 簡易パーサー: (\d+)([mpsz])
  const parts = str.match(/(\d+)([mopsz])/g);
  if (!parts) return [];

  parts.forEach(part => {
    const typeChar = part.slice(-1);
    const nums = part.slice(0, -1);
    let type = 'man';
    if (typeChar === 'p') type = 'pin';
    if (typeChar === 's') type = 'sou';
    if (typeChar === 'z') type = 'wind'; // wind/dragon

    for (const char of nums) {
      const val = parseInt(char);
      let suit = type;
      let value = val;
      if (typeChar === 'z') {
        if (val <= 4) { suit = 'wind'; value = val; }
        else { suit = 'dragon'; value = val - 4; }
      }
      tiles.push({ id: `t-${id++}`, suit: suit as any, value });
    }
  });
  return tiles.sort((a, b) => { // 簡易ソート
    if (a.suit !== b.suit) return a.suit.localeCompare(b.suit);
    return a.value - b.value;
  });
};

describe('リーチ可否 (canRiichi) 判定ロジック', () => {

  test('標準的なテンパイ手', () => {
    // 123m 456m 789m 11p 23p (1p-4p待ち)
    const hand = createHand("123456789m1123p");
    expect(canRiichi(hand, [], 25000)).toBe(true);
  });

  test('ノーテン手 (1シャンテン)', () => {
    // 123m 456m 789m 12p 45p (バラバラ)
    const hand = createHand("123456789m1245p");
    expect(canRiichi(hand, [], 25000)).toBe(false);
  });

  test('暗カンを含むテンパイ (リーチ可)', () => {
    // 123p 456p 789p 12s + 暗カン2222m
    // 暗カンはメンゼン扱い
    const hand = createHand("123456789p12s");
    const meld: Meld = { type: 'ankan', tiles: createHand("2222m") };
    expect(canRiichi(hand, [meld], 25000)).toBe(true);
  });

  test('明ポンを含むテンパイ (リーチ不可)', () => {
    const hand = createHand("123456789p12s");
    const meld: Meld = { type: 'pon', tiles: createHand("222m") };
    expect(canRiichi(hand, [meld], 25000)).toBe(false);
  });

  test('持ち点が1000点未満 (リーチ不可)', () => {
    const hand = createHand("123456789m1123p");
    expect(canRiichi(hand, [], 900)).toBe(false);
  });

  test('七対子イージャンテン・テンパイ形', () => {
    // 11 22 33 44 55 66 1p (待ち1p単騎)
    const hand = createHand("112233445566m1p");
    expect(canRiichi(hand, [], 25000)).toBe(true);
  });

  test('ユーザー報告の手牌 (234m 456p 223789s 東東) - リーチ可能', () => {
    // 234m 456p 223789s 11z (East)
    const hand = createHand("234m456p223789s11z");
    expect(canRiichi(hand, [], 25000)).toBe(true);
  });
});
