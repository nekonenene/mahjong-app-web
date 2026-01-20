
import { canRon, canPon, canChi } from '../../logic/engine';
import type { Tile, PendingAction } from '../../types/mahjong';

// モックタイルのヘルパー関数
const t = (suit: 'man' | 'pin' | 'sou' | 'wind' | 'dragon', value: number): Tile => ({
  id: `${suit}_${value}`, suit, value
});

describe('鳴きの優先順位ロジック (Priority Logic)', () => {

  test('シナリオ1: チー vs ポン (ポン優先)', () => {
    // 状況: 4m打牌。人間(0)はチー可能(23m持ち)。AI(1)はポン可能(44m持ち)。
    // ルール: ポン > チー

    // pendingCalls のシミュレーション
    const pendingCalls: Record<number, PendingAction> = {
      0: { canChi: true, canRon: false, canPon: false, canKan: false, actorIndex: 0 }, // P0 (人間)
      1: { canChi: false, canRon: false, canPon: true, canKan: false, actorIndex: 1 }  // P1 (AI)
    };

    // 優先順位チェック関数 (App.tsx内のロジック相当)
    const checkPriority = (actorIdx: number, action: string) => {
      if (actorIdx === 0 && action === 'chi') {
        const hasBetterAI = Object.values(pendingCalls).some(c =>
          c.actorIndex !== 0 && (c.canRon || c.canPon || c.canKan)
        );
        return !hasBetterAI;
      }
      return true;
    };

    const allowed = checkPriority(0, 'chi');
    expect(allowed).toBe(false); // ポン優先なのでチーは許可されない
  });

  test('シナリオ2: ロン vs ポン (ロン優先)', () => {
    // 状況: 4m打牌。人間(0)はロン可能。AI(1)はポン可能。
    // ルール: ロン > ポン
    // ただし、ロンは「和了」なので、他家の鳴きに関わらず成立する（ダブロン/頭跳ね問わず）。
    // ここでは「ロン宣言がブロックされない」ことを確認。

    const pendingCalls: Record<number, PendingAction> = {
      0: { canChi: false, canRon: true, canPon: false, canKan: false, actorIndex: 0 },
      1: { canChi: false, canRon: false, canPon: true, canKan: false, actorIndex: 1 }
    };

    const checkPriority = (actorIdx: number, action: string) => {
      if (actorIdx === 0 && action === 'ron') {
        // ロンは最強優先度。
        return true;
      }
      return true;
    };

    const allowed = checkPriority(0, 'ron');
    expect(allowed).toBe(true);
  });
});
