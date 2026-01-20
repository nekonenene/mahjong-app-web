
import { calculateScore } from '../../logic/scoring';

describe('点数計算ロジック (Scoring Logic) - 本場対応', () => {

  test('親のロン和了 (30符1翻, 1本場)', () => {
    // 30符1翻 = 1500点 (親)
    // 1本場 = +300点
    // 合計期待値: 1800点
    const res = calculateScore(1, 30, true, true, 0, 1, 1, 0); // isDealer=true

    expect(res.total).toBe(1800);
  });

  test('子のツモ和了 (30符1翻, 2本場)', () => {
    // 30符1翻 = 300/500点 (子)
    // 2本場 = 各家+200点支払い?
    // 通常の点数授受:
    // 親払い: 500点
    // 子払い: 300点
    // 本場加算: 各 +100点 × 2本場 = +200点ずつ
    // 親支払い合計: 500 + 200 = 700
    // 子支払い合計: 300 + 200 = 500
    // 総得点: 700 + 500 + 500 (自分除く2人) ? 
    // 3人打ちではないので、他家は2人(子1, 親1)。合計支払い者は2人？
    // いえ、四人麻雀です。
    // 自分以外の3人が支払い。
    // 親: 500 + 200 = 700
    // 子A: 300 + 200 = 500
    // 子B: 300 + 200 = 500
    // 合計: 1700点

    const res = calculateScore(1, 30, false, false, 0, null, 2, 3); // isDealer=false, isRon=false. DealerIdx=3

    // 親(3)の支払い
    expect(res.payments[3]).toBe(700);
    // 子(1, 2)の支払い
    expect(res.payments[1]).toBe(500);
    expect(res.payments[2]).toBe(500);
    // 合計
    expect(res.total).toBe(1700);
  });
});
