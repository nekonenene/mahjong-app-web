
import { calculateScore } from '../../logic/scoring';

describe('ダブロン (Double Ron) ロジックテスト', () => {
  const discarderIdx = 0; // 東家（放銃）
  const winner1Idx = 1;   // 南家（和了1）
  const winner2Idx = 3;   // 北家（和了2）

  test('頭跳ね（Atamahane）によるリーチ棒の優先順位確認', () => {
    // 状況: 放銃者(0)から見て、南家(1)と北家(3)がアガった。
    // 頭跳ねルールでは、放銃者からツモ番が早い方が供託を得る。
    // 0 -> 1 (南家) : 距離1
    // 0 -> 3 (北家) : 距離3
    // よって南家が優先されるべき。

    const winners = [winner1Idx, winner2Idx];
    const sortedWinners = winners.sort((a, b) => {
      const distA = (a - discarderIdx + 4) % 4;
      const distB = (b - discarderIdx + 4) % 4;
      return distA - distB;
    });

    expect(sortedWinners[0]).toBe(winner1Idx);
  });

  test('ダブロン時の点数支払いが合算されているか確認', () => {
    // 両者満貫（8000点）とする
    const res1 = calculateScore(5, 30, false, true, winner1Idx, discarderIdx, 0, 0);
    const res2 = calculateScore(5, 30, false, true, winner2Idx, discarderIdx, 0, 0);

    const pay1 = res1.payments[discarderIdx];
    const pay2 = res2.payments[discarderIdx];
    const totalPay = pay1 + pay2;

    expect(pay1).toBe(8000);
    expect(pay2).toBe(8000);
    expect(totalPay).toBe(16000);
  });
});
