
describe('厳密なカン・王牌ロジック (Strict Kan Logic) シミュレーション', () => {

  test('王牌（Dead Wall）が14牌残ることを確認', () => {
    // 壁牌のシミュレーション
    let wallLength = 136;
    const DEAL_COUNT = 13 * 4 + 1; // 53牌配布済み
    wallLength -= DEAL_COUNT; // 83

    // 14牌残るまでツモ
    let turns = 0;
    while (wallLength > 14) {
      wallLength--;
      turns++;
    }

    expect(wallLength).toBe(14);
    // 83 - 14 = 69ターン
    expect(turns).toBe(69);
  });

  test('カンのリンシャン牌取得による王牌消費シミュレーション', () => {
    // カンが発生するとリンシャン牌をツモるため、1牌消費する。
    // しかし王牌の数は14で維持される必要がある。
    // 現代ルールでは、海底牌が1つ手前にずれる（ツモ回数が1回減る）。

    // 仮に残り20牌からスタート
    let wallLength = 20;

    // リンシャン牌取得
    wallLength--; // 19

    // 残り王牌14までツモ
    let turns = 0;
    while (wallLength > 14) {
      wallLength--;
      turns++;
    }

    expect(wallLength).toBe(14);
    // 19 - 14 = 5ターン
    // カンなし(20-14=6)に比べて1ターン減っていることが正解
    expect(turns).toBe(5);
  });
});
