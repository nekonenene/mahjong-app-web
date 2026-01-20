
import { advanceRound } from '../../logic/gameLoop';
import type { GameState, Player } from '../../types/mahjong';

// モックプレイヤー作成ヘルパー
const mockPlayer = (id: string, score: number): Player => ({
  id, name: id, hand: [], discards: [], melds: [], isDealer: false,
  score, isRiichi: false, isDoubleRiichi: false, riichiDiscardIndex: null
});

// モックGameState
const mockState: GameState = {
  wall: [], players: [
    mockPlayer('p1', 25000),
    mockPlayer('p2', 25000),
    mockPlayer('p3', 25000),
    mockPlayer('p4', 25000)
  ],
  currentPlayerIndex: 0, turnCount: 0, lastDiscardedTile: null, gameStatus: 'playing',
  winner: null, winningHand: null, winningTile: null, yakuResult: null, scoreBreakdown: null, scoreDeltas: null,
  pendingCalls: {},
  gameMode: 'east', currentRound: 1, roundWind: 'east', honba: 0, riichiSticks: 0, turnState: 'discarding',
  doraIndicators: [], uraDoraIndicators: [], pendingAction: null, lastActionType: 'draw', isDebugMode: false
};

describe('トビ (Bankruptcy) 判定ロジック', () => {

  test('全員点数プラスならゲーム継続', () => {
    const res = advanceRound(mockState, { winner: null, isDealerWin: false, isDraw: true });
    expect(res.shouldEndGame).toBe(false);
  });

  test('誰かがマイナス点（トビ）ならゲーム終了', () => {
    const negativeState = {
      ...mockState,
      players: [
        mockPlayer('p1', 25000),
        mockPlayer('p2', -100), // トビ発生
        mockPlayer('p3', 25000),
        mockPlayer('p4', 25000)
      ]
    };
    const res = advanceRound(negativeState, { winner: null, isDealerWin: false, isDraw: true });
    expect(res.shouldEndGame).toBe(true);
  });

  test('0点はトビ扱いではない（継続）', () => {
    // 一般的なルールでは0点ちょうどはトビの場合が多いが、
    // ここでは < 0 の判定（厳密）を確認する。
    // ※もし仕様変更があればここも修正する。
    const zeroState = {
      ...mockState,
      players: [
        mockPlayer('p1', 25000),
        mockPlayer('p2', 0), // 0点
        mockPlayer('p3', 25000),
        mockPlayer('p4', 25000)
      ]
    };
    const res = advanceRound(zeroState, { winner: null, isDealerWin: false, isDraw: true });
    // 現状の実装: score < 0 で終了なら false
    expect(res.shouldEndGame).toBe(false);
  });
});
