
import { checkTenpai, sortHand } from '../../logic/engine';
import type { Tile } from '../../types/mahjong';

// 手牌作成ヘルパー
const createHand = (str: string): Tile[] => {
  const tiles: Tile[] = [];
  let id = 0;
  const parts = str.match(/(\d+)([mopsz])/g);
  if (!parts) return [];

  parts.forEach(part => {
    const typeChar = part.slice(-1);
    const nums = part.slice(0, -1);
    for (const char of nums) {
      const val = parseInt(char);
      let suit = 'man';
      let value = val;

      if (typeChar === 'p') suit = 'pin';
      else if (typeChar === 's') suit = 'sou';
      else if (typeChar === 'z') {
        if (val <= 4) { suit = 'wind'; value = val; }
        else { suit = 'dragon'; value = val - 4; }
      }
      // @ts-ignore
      tiles.push({ id: `t-${id++}`, suit, value });
    }
  });
  return sortHand(tiles);
};

describe('コアエンジン (Engine) テンパイ判定テスト', () => {

  test('平和形のテンパイ', () => {
    // 123m 456m 789m 11p 23p (1-4p待ち)
    const hand = createHand("123456789m1123p");
    expect(checkTenpai(hand)).toBe(true);
  });

  test('ノーテン (1シャンテン)', () => {
    // 123m 456m 789m 12p 58s (バラバラ)
    const hand = createHand("123456789m12p58s");
    expect(checkTenpai(hand)).toBe(false);
  });

  test('七対子テンパイ', () => {
    // 11 22 33 44 55 66 m 7m (7m待ち)
    const hand = createHand("1122334455667m");
    expect(checkTenpai(hand)).toBe(true);
  });

  test('国士無双テンパイ (13面待ち含む)', () => {
    // 19m 19p 19s 1234567z (13面待ちテンパイ形)
    // ※現在のエンジンが13面待ちをテンパイと判定できるか確認
    const hand = createHand("19m19p19s1234567z");
    expect(checkTenpai(hand)).toBe(true);
  });

  test('二盃口形テンパイ', () => {
    // 112233m 112233p 5p
    const hand = createHand("112233m112233p5p");
    expect(checkTenpai(hand)).toBe(true);
  });

  test('九蓮宝燈形テンパイ', () => {
    // 111 2345678 999 m
    const hand = createHand("1112345678999m");
    expect(checkTenpai(hand)).toBe(true);
  });
});
