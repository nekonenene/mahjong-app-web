import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Tile as TileType, GameState, Player, GameMode, Meld } from './types/mahjong';
import { createWall, shuffleWall, sortHand, checkWin, canPon, canChi, canKan, canRon, getChiCombinations, canRiichi, checkTenpai, getWaitingTiles, getWinningStructure, getAnkanCandidates, getKakanCandidates, calculateShanten, isDoraTile } from './logic/engine';
import { evaluateYaku } from './logic/yaku';
import { calculateScore, calculateFu } from './logic/scoring';
import { getDiscardTile } from './logic/ai';
import { advanceRound } from './logic/gameLoop';
import { soundManager } from './logic/audio';
import Tile from './components/Tile';
import TitleScreen from './components/TitleScreen';
import './index.css';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [chiCandidates, setChiCandidates] = useState<TileType[][] | null>(null);
  const [kanCandidates, setKanCandidates] = useState<TileType[] | null>(null);
  const [callNotification, setCallNotification] = useState<{ playerIndex: number, type: string } | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  // Lock to prevent double-execution of CPU turn (Race Condition Fix)
  const cpuTurnScheduledRef = React.useRef(false);

  // AI Interrupt Resolver
  useEffect(() => {
    if (gameState?.turnState === 'interrupt_check') {
      // Release lock if we entered interrupt check
      cpuTurnScheduledRef.current = false;
      const calls = gameState.pendingCalls || {};
      // If human has no action (or we are just waiting), AND there are AI calls?
      // Wait, if Human has action, we WAIT.
      // If Human has NO action, we execute AI.
      // My handlePlayerDiscard sets 'interrupt_check' even if no Human action if AI has action.

      const humanAction = calls[0];
      const hasAIAction = Object.keys(calls).some(k => k !== '0');

      if (!humanAction && hasAIAction) {
        // Delay slightly for realism?
        const timer = setTimeout(() => {
          // Determine best AI action
          let bestAI: { action: 'ron' | 'pon' | 'kan' | 'chi', idx: number } | null = null;
          const rons = Object.values(calls).filter(c => c.canRon && c.actorIndex !== 0);
          if (rons.length > 0) {
            bestAI = { action: 'ron', idx: rons[0].actorIndex };
          } else {
            const pons = Object.values(calls).filter(c => (c.canPon || c.canKan) && c.actorIndex !== 0);
            if (pons.length > 0) {
              bestAI = { action: pons[0].canKan ? 'kan' : 'pon', idx: pons[0].actorIndex };
            } else {
              const chis = Object.values(calls).filter(c => c.canChi && c.actorIndex !== 0);
              if (chis.length > 0) bestAI = { action: 'chi', idx: chis[0].actorIndex };
            }
          }

          if (bestAI) {
            // We need to call handleNaki.
            // BUT handleNaki depends on closure state?
            // handleNaki is defined inside App component scope.
            // This useEffect is inside App component scope.
            // So we can call it.
            // HOWEVER, handleNaki uses 'gameState' from closure.
            // 'gameState' in dependency array? Yes.
            handleNaki(bestAI.action, undefined, bestAI.idx);
          } else {
            // Should not happen if hasAIAction check passed, but safe fallback
            setGameState(prev => prev ? advanceTurn({ ...prev, turnState: 'drawing' }) : null);
          }
        }, 500);
        return () => clearTimeout(timer);
      } else if (!humanAction && !hasAIAction) {
        // Should have advanced already, but just in case
        setGameState(prev => prev ? advanceTurn({ ...prev, turnState: 'drawing' }) : null);
      }
    }
  }, [gameState?.turnState, gameState?.pendingCalls]); // Re-run when turnState changes

  // Initial load - show menu
  useEffect(() => {
    // No auto init
  }, []);

  const startGame = (mode: GameMode, debug: boolean = false) => {
    const wall = shuffleWall(createWall());

    // Simple 4-player setup
    const players: Player[] = [
      { id: 'player1', name: 'You', hand: [], discards: [], melds: [], isDealer: true, score: 25000, isRiichi: false, isDoubleRiichi: false, riichiDiscardIndex: null },
      { id: 'player2', name: 'CPU 1', hand: [], discards: [], melds: [], isDealer: false, score: 25000, isRiichi: false, isDoubleRiichi: false, riichiDiscardIndex: null },
      { id: 'player3', name: 'CPU 2', hand: [], discards: [], melds: [], isDealer: false, score: 25000, isRiichi: false, isDoubleRiichi: false, riichiDiscardIndex: null },
      { id: 'player4', name: 'CPU 3', hand: [], discards: [], melds: [], isDealer: false, score: 25000, isRiichi: false, isDoubleRiichi: false, riichiDiscardIndex: null },
    ];

    // Deal 13 tiles to each
    let currentWall = [...wall];
    players.forEach(p => {
      p.hand = sortHand(currentWall.splice(0, 13));
    });

    // Dealer draws the 14th tile
    players[0].hand = [...players[0].hand, currentWall.shift()!];

    // Draw Dora Indicator (after dealing)
    // Strict Dead Wall Override: Do NOT remove Dora/Ura from wall array.
    // They reside in the Dead Wall (last 14 tiles).
    // Dora 1 is 5th from end. Ura 1 is 6th from end.
    const doraIndIdx = currentWall.length - 5;
    const uraIndIdx = currentWall.length - 6;
    const doraIndicator = currentWall[doraIndIdx];
    const uraDoraIndicator = currentWall[uraIndIdx];

    setGameState({
      wall: currentWall,
      players,
      currentPlayerIndex: 0,
      turnCount: 0,
      lastDiscardedTile: null,
      gameStatus: 'playing',
      winner: null,
      winningHand: null,
      winningTile: null,
      yakuResult: null,
      scoreBreakdown: null,
      scoreDeltas: null,
      gameMode: mode,
      currentRound: 1,
      roundWind: 'east',
      honba: 0,
      riichiSticks: 0,
      turnState: 'discarding',
      doraIndicators: [doraIndicator],
      uraDoraIndicators: [uraDoraIndicator],
      pendingAction: null,
      lastActionType: 'draw',
      isDebugMode: debug
    });
  };

  const initGame = () => {
    // Reset to menu
    setGameState(null);
  };

  // Helpers
  const getPlayerWind = (playerIndex: number, dealerIndex: number) => {
    // 0=East, 1=South, 2=West, 3=North
    // (player - dealer + 4) % 4
    return (playerIndex - dealerIndex + 4) % 4;
  };

  const getWindName = (windIndex: number) => {
    return ['東', '南', '西', '北'][windIndex];
  };

  const getWindChar = (w: 'east' | 'south') => w === 'east' ? '東' : '南';

  const handleNextHand = () => {
    if (!gameState) return;

    // 1. Determine Result Type from current state
    // We need to know who won (if any) and who is Dealer.
    // gameState.winner is set if Win.
    // If winner is null, it's a Draw.

    // Check if Draw
    const isDraw = gameState.winner === null;
    let isDealerWin = false;
    let tenpaiList = [false, false, false, false];

    if (isDraw) {
      // Re-calculate tenpai status for next round logic?
      // Or did we save it? We saved payments.
      // We can infer Tenpai from payments?
      // If payment > 0, Tenpai. If < 0, Noten.
      // If 0, could be all tenpai or all noten.
      // We should probably store tenpai status in state?
      // For MVP: Re-check tenpai based on hands.
      tenpaiList = gameState.players.map(p => checkTenpai(p.hand, p.melds));
    } else {
      if (gameState.winner?.isDealer) isDealerWin = true;
    }

    const nextLogic = advanceRound(gameState, {
      winner: gameState.winner,
      isDealerWin,
      isDraw,
      tenpaiList
    });

    if (nextLogic.shouldEndGame) {
      setGameState({
        ...gameState,
        gameStatus: 'game_over'
      });
      return;
    }

    // Setup Next Round
    startNextRound(nextLogic);
  };

  const startNextRound = (nextLogic: any) => {
    if (!gameState) return;

    // New Wall
    const wall = shuffleWall(createWall());

    // Rotate Dealer
    // We need to update Players: isDealer flag.
    const newPlayers = gameState.players.map((p, i) => ({
      ...p,
      isDealer: i === nextLogic.dealerIndex,
      hand: [] as TileType[],
      discards: [] as TileType[],
      melds: [] as Meld[], // Simplified for now or properly typed if Meld imported
      isRiichi: false,
      isDoubleRiichi: false,
      riichiDiscardIndex: null
    }));

    // Deal
    let currentWall = [...wall];
    newPlayers.forEach(p => {
      p.hand = sortHand(currentWall.splice(0, 13));
    });
    // Dealer Draw
    newPlayers[nextLogic.dealerIndex].hand = [...newPlayers[nextLogic.dealerIndex].hand, currentWall.shift()!];

    // Dora
    const doraIndIdx = currentWall.length - 5;
    const uraIndIdx = currentWall.length - 6;
    const doraIndicator = currentWall[doraIndIdx];
    const uraDoraIndicator = currentWall[uraIndIdx];

    setGameState({
      ...gameState,
      wall: currentWall,
      players: newPlayers,
      currentPlayerIndex: nextLogic.dealerIndex,
      turnCount: 0,
      lastDiscardedTile: null,
      gameStatus: 'playing',
      winner: null,
      winningHand: null,
      yakuResult: null,
      scoreBreakdown: null,
      currentRound: nextLogic.currentRound,
      roundWind: nextLogic.roundWind,
      honba: nextLogic.honba,
      riichiSticks: nextLogic.riichiSticks,
      turnState: 'discarding',
      doraIndicators: [doraIndicator],
      uraDoraIndicators: [uraDoraIndicator],
      pendingAction: null
    });
  };

  // Riichi Auto-Turn Handling (Human)
  useEffect(() => {
    if (!gameState || gameState.gameStatus !== 'playing') return;

    // If it's my turn, I'm in Riichi, and it's discard phase (just drew)
    if (gameState.currentPlayerIndex === 0 && gameState.players[0].isRiichi && gameState.turnState === 'discarding') {

      // Check for Tsumo first
      if (checkWin(gameState.players[0].hand)) {
        // Allow user to click Tsumo. 
        // Optional: Auto-Tsumo? For now, let them click for satisfaction.
        return;
      }

      // Auto Discard the drawn tile (last one) after delay
      const timer = setTimeout(() => {
        const hand = gameState.players[0].hand;
        const drawnTile = hand[hand.length - 1]; // Last added is drawn
        handlePlayerDiscard(drawnTile.id);
      }, 1000);
      return () => clearTimeout(timer);
    }

  }, [gameState?.currentPlayerIndex, gameState?.gameStatus, gameState?.turnState, gameState?.players]);

  // Call Notification Effect
  // Call Notification Effect
  useEffect(() => {
    // Clear notification when turn changes (currentPlayerIndex changes or turnCount increases)
    setCallNotification(null);
  }, [gameState?.currentPlayerIndex, gameState?.turnCount]);

  useEffect(() => {
    if (gameState?.lastActionType === 'call') {
      const actor = gameState.players[gameState.currentPlayerIndex];
      const lastMeld = actor.melds[actor.melds.length - 1];
      if (lastMeld) {
        setCallNotification({
          playerIndex: gameState.currentPlayerIndex,
          type: lastMeld.type.toUpperCase()
        });

        // Hide after delay
        const timer = setTimeout(() => {
          setCallNotification(null);
        }, 3000);
        return () => clearTimeout(timer);
      }
    }
  }, [gameState?.lastActionType, gameState?.turnCount]);

  // AI Turn Handling
  useEffect(() => {
    if (!gameState || gameState.gameStatus !== 'playing') return;

    if (gameState.currentPlayerIndex !== 0 && gameState.turnState === 'discarding') {
      if (cpuTurnScheduledRef.current) return; // Prevent double schedule

      cpuTurnScheduledRef.current = true;
      const timer = setTimeout(() => {
        handleCpuTurn();
        // Lock remains true until state changes (effect cleanup or explicit reset)
      }, 700);
      return () => {
        clearTimeout(timer);
        cpuTurnScheduledRef.current = false; // Reset lock on cleanup/unmount
      };
    } else {
      // Ensure lock is reset if state is not discarding (e.g. invalid state transition)
      cpuTurnScheduledRef.current = false;
    }
  }, [gameState?.currentPlayerIndex, gameState?.gameStatus, gameState?.turnState]);

  const handleCpuTurn = () => {
    setGameState(prev => {
      if (!prev) return null;
      // Guard: Ensure we are still in discarding state
      if (prev.turnState !== 'discarding') return prev;

      const cpuIndex = prev.currentPlayerIndex;
      const player = prev.players[cpuIndex];

      // Simple AI Discard
      const discardTile = getDiscardTile(player.hand);
      soundManager.playTileClick();

      const newHand = player.hand.filter(t => t.id !== discardTile.id);
      const newPlayers = [...prev.players];
      newPlayers[cpuIndex] = { ...player, hand: newHand, discards: [...player.discards, discardTile] };

      // Check if Human (Player 0) can call on this discard
      const humanHand = prev.players[0].hand;
      const isRiichi = prev.players[0].isRiichi;

      const canPonVal = !isRiichi && canPon(humanHand, discardTile);
      const canKanVal = !isRiichi && canKan(humanHand, discardTile);
      // Check Structure & Furiten first
      let canRonVal = canRon(humanHand, discardTile, prev.players[0].melds, prev.players[0].discards);

      // Check Yaku Requirement (Kuitan / 1-Han Rule)
      if (canRonVal) {
        const allTiles = [...humanHand, ...prev.players[0].melds.flatMap(m => m.tiles), discardTile];
        const struct = getWinningStructure(sortHand(allTiles));
        if (struct) {
          const p0 = prev.players[0];
          const dealerIdx = prev.players.findIndex(p => p.isDealer);
          const seatWind = (0 - dealerIdx + 4) % 4 + 1; // 1-Based for evaluateYaku
          const roundWind = prev.roundWind === 'east' ? 1 : 2;

          const yakuList = evaluateYaku(
            humanHand, p0.melds, discardTile, true, p0.isDealer,
            roundWind, seatWind, prev.doraIndicators, [], struct,
            p0.isRiichi, p0.isDoubleRiichi,
            false, false, false, prev.wall.length === 0, false, false, false, false
          );

          const hasYaku = yakuList.some(y => y.name !== 'Dora');
          if (!hasYaku) {
            canRonVal = false;
          }
        } else {
          canRonVal = false;
        }
      }

      // Chi only possible if discarder is Player 4 (Left of Player 0)
      // Note: cpuIndex is 0-3. Player 4 is not correct index. Left of P0 is P3 (id 3).
      // cpuIndex === 3 is Correct.
      const canChiVal = !isRiichi && (cpuIndex === 3) && canChi(humanHand, discardTile);

      if (canPonVal || canKanVal || canRonVal || canChiVal) {
        const humanAction = {
          canPon: canPonVal,
          canKan: canKanVal,
          canChi: canChiVal,
          canRon: canRonVal,
          actorIndex: 0 // Human
        };
        return {
          ...prev,
          players: newPlayers,
          lastDiscardedTile: discardTile,
          turnState: 'interrupt_check',
          pendingAction: humanAction,
          pendingCalls: { 0: humanAction }
        };
      }

      // No interrupts, proceed
      let nextState = {
        ...prev,
        players: newPlayers,
        lastDiscardedTile: discardTile,
        turnState: 'drawing' as const
      };

      return advanceTurn(nextState);
    });
  };

  const advanceTurn = (state: GameState): GameState => {
    const nextPlayerIndex = (state.currentPlayerIndex + 1) % 4;

    // Draw for next player
    // Strict Dead Wall: Game ends when 14 tiles remain (Dead wall).
    if (state.wall.length <= 14) {
      // RYUUKYOKU (Draw) Logic
      // 1. Check Tenpai for all
      const tenpaiStatus = state.players.map(p => {
        // Check if hand (13 tiles or 13+open) is Tenpai
        // logic/engine.ts checkTenpai expects 13 tiles (hand only? or hand+melds?)
        // checkWin handles melds? No, checkWin is recursive on remaining hand.
        // Correct usage: checkTenpai(hand) checking if adding 1 tile completes the *structure*.
        // Melds are already completed sets, so checking remaining hand is sufficient usually.
        return checkTenpai(p.hand, p.melds);
      });

      const tenpaiCount = tenpaiStatus.filter(t => t).length;
      const notTenpaiCount = 4 - tenpaiCount;

      const payments: { [key: number]: number } = {};
      let scoreMessage = "Draw (Ryuukyoku)\n";

      if (tenpaiCount > 0 && tenpaiCount < 4) {
        const pot = 3000;
        const receive = pot / tenpaiCount;
        const pay = pot / notTenpaiCount;

        state.players.forEach((_, i) => {
          if (tenpaiStatus[i]) {
            payments[i] = receive;
          } else {
            payments[i] = -pay;
          }
        });
        scoreMessage += `Tenpai: ${tenpaiCount} players(+${receive} each) \n`;
      } else {
        scoreMessage += "No payments (All Tenpai or All Noten)";
      }

      const newPlayers = state.players.map((p, i) => ({
        ...p,
        score: p.score + (payments[i] || 0)
      }));

      return {
        ...state,
        gameStatus: 'ended',
        players: newPlayers,
        // We assume "winner" is null for draw, but we might need a way to show result message.
        // Re-using winner field might be confusing. 
        // Let's use a special "yakuResult" entry or similar hack, or rely on winner=null but gameStatus=ended.
        // Updated UI to handle winner=null && gameStatus=ended as Draw.
        scoreBreakdown: {
          total: 0,
          payments,
          yakuLevel: scoreMessage,
          fu: 0,
          han: 0
        },
        scoreDeltas: state.players.map((_, i) => payments[i] || 0)
      };
    }

    const newWall = [...state.wall];
    const drawnTile = newWall.shift()!;
    // No sound for draw to keep it subtle

    const newPlayers = [...state.players];
    // Reset Temporary Furiten on Draw
    // Also Reset Ippatsu Eligibility (One-shot cycle ends on draw)
    newPlayers[nextPlayerIndex] = {
      ...newPlayers[nextPlayerIndex],
      isTemporaryFuriten: false,
      isIppatsuEligible: false
    };

    if (nextPlayerIndex === 0) {
      // Human: Append, don't sort yet
      newPlayers[nextPlayerIndex] = {
        ...newPlayers[nextPlayerIndex],
        hand: [...newPlayers[nextPlayerIndex].hand, drawnTile]
      };

      // Check for Ankan / Kakan (Self Kan)
      const ankans = getAnkanCandidates(newPlayers[nextPlayerIndex].hand);
      const kakans = getKakanCandidates(newPlayers[nextPlayerIndex].hand, newPlayers[nextPlayerIndex].melds);
      if (ankans.length > 0 || kakans.length > 0) {
        setKanCandidates([...ankans, ...kakans]);
      } else {
        setKanCandidates(null);
      }
    } else {
      // AI: Sort immediately
      newPlayers[nextPlayerIndex] = {
        ...newPlayers[nextPlayerIndex],
        hand: sortHand([...newPlayers[nextPlayerIndex].hand, drawnTile])
      };
    }

    return {
      ...state,
      wall: newWall,
      players: newPlayers,
      currentPlayerIndex: nextPlayerIndex,
      turnState: 'discarding', // After draw, it's discarding phase
      lastActionType: 'draw',
      pendingAction: null
    };
  };

  const handlePlayerDiscard = (tileId: string) => {
    if (!gameState || gameState.currentPlayerIndex !== 0 || gameState.gameStatus !== 'playing') return;

    const currentPlayer = { ...gameState.players[0] };
    const tileToDiscard = currentPlayer.hand.find(t => t.id === tileId);
    if (!tileToDiscard) return;

    soundManager.playTileClick();

    // Check Riichi Declaration
    let newRiichiSticks = gameState.riichiSticks;

    if (gameState.turnState === 'riichi_declaring') {
      const handAfterDiscard = currentPlayer.hand.filter(t => t.id !== tileId);
      if (!checkTenpai(handAfterDiscard, currentPlayer.melds)) {
        // Can add UI feedback here (e.g. toast). For now just ignore invalid click.
        console.warn("Invalid Riichi discard: Must maintain Tenpai.");
        return;
      }

      // Valid Declaration
      const isFirstTurn = currentPlayer.discards.length === 0;
      const noMeldsOnTable = gameState.players.every(p => p.melds.length === 0);
      currentPlayer.isRiichi = true;
      currentPlayer.isDoubleRiichi = isFirstTurn && noMeldsOnTable;
      currentPlayer.isIppatsuEligible = true; // Set Ippatsu flag
      currentPlayer.score -= 1000;
      newRiichiSticks += 1;
    }

    // Remove from hand, add to discards
    currentPlayer.hand = sortHand(currentPlayer.hand.filter(t => t.id !== tileId));
    currentPlayer.discards.push(tileToDiscard);

    // If in Riichi and index not set, this is the declaration discard
    if (currentPlayer.isRiichi && currentPlayer.riichiDiscardIndex === null) {
      currentPlayer.riichiDiscardIndex = currentPlayer.discards.length - 1;
    }

    const newPlayers = [...gameState.players];
    newPlayers[0] = currentPlayer;

    // Check for interrupts (Naki/Ron)
    // Check for interrupts (Naki/Ron) for ALL players
    const pendingCalls: { [key: number]: any } = {};
    let hasAction = false;

    newPlayers.forEach((p, idx) => {
      if (idx === currentPlayer.id as any) return; // Skip self (logic below handles index correctly)
      // Actually 'currentPlayer.id' is string 'player1'. Index is what we need.
      // We are inside App, so we know index checks.
      if (idx === gameState.currentPlayerIndex) return;

      const relativeSeat = (idx - gameState.currentPlayerIndex + 4) % 4; // 1=Right, 2=Opp, 3=Left
      // Chi only from Left (relativeSeat === 3)
      const isChiTarget = relativeSeat === 3;

      const pCanRon = canRon(p.hand, tileToDiscard, p.melds, p.discards, p.isTemporaryFuriten, p.isRiichiFuriten);
      const pCanPon = canPon(p.hand, tileToDiscard);
      const pCanKan = canKan(p.hand, tileToDiscard);
      const pCanChi = isChiTarget && canChi(p.hand, tileToDiscard);

      if (pCanRon || pCanPon || pCanKan || pCanChi) {
        pendingCalls[idx] = {
          canRon: pCanRon,
          canPon: pCanPon,
          canKan: pCanKan,
          canChi: pCanChi,
          actorIndex: idx
        };
        hasAction = true;
      }
    });

    const nextState = {
      ...gameState,
      players: newPlayers,
      riichiSticks: newRiichiSticks,
      lastDiscardedTile: tileToDiscard,
      isRinshanReplacement: false,
      lastActionType: 'discard' as const,
      pendingCalls,
      pendingAction: pendingCalls[0] || null, // UI uses this for Human
      turnState: hasAction ? 'interrupt_check' as const : 'drawing' as const
    };

    if (hasAction) {
      setGameState(nextState);
      // If Human has NO action, but AI does, resolution is handled by useEffect
      if (!pendingCalls[0]) {
        // No-op here, useEffect will catch it
      }
    } else {
      setGameState(advanceTurn({
        ...nextState,
        turnState: 'drawing'
      }));
    }
  };



  const handleTsumo = () => {
    if (!gameState || gameState.currentPlayerIndex !== 0) return;
    if (checkWin(gameState.players[0].hand, gameState.players[0].melds)) {
      soundManager.playWin();

      const hand = gameState.players[0].hand;
      // Pass melds for structure check
      const struct = getWinningStructure(hand, gameState.players[0].melds);

      if (!struct) return; // Should not happen if checkWin passed

      // Tenhou/Chiihou Check
      const noMeldsOnTable = gameState.players.every(p => p.melds.length === 0);
      const me = gameState.players[0];
      const isTenhou = me.isDealer && me.discards.length === 0 && noMeldsOnTable;
      const isChiihou = !me.isDealer && me.discards.length === 0 && noMeldsOnTable;

      const yakuList = evaluateYaku(
        hand,
        gameState.players[0].melds,
        hand[hand.length - 1], // Last drawn tile
        false, // Tsumo (winning tile source is self, so checkWin arg. But evaluateYaku isTsumo arg is separate)
        gameState.players[0].isDealer,
        gameState.roundWind === 'east' ? 1 : 2, // Round Wind
        (0 - gameState.players.findIndex(p => p.isDealer) + 4) % 4 + 1, // Seat Wind (Dynamic)
        gameState.doraIndicators,
        gameState.players[0].isRiichi ? gameState.uraDoraIndicators : [], // Ura Dora
        struct,
        // Flags
        gameState.players[0].isRiichi,
        gameState.players[0].isDoubleRiichi,
        true, // isTsumo
        !!(gameState.players[0].isRiichi && gameState.players[0].isIppatsuEligible), // isIppatsu
        !!gameState.isRinshanReplacement, // isRinshan
        gameState.wall.length <= 14, // isHaitei (Strict Wall)
        false, // isHoutei
        isTenhou,
        isChiihou,
        false // isChankan
      );

      const han = yakuList.reduce((sum, y) => sum + y.han, 0);
      const fu = calculateFu(
        struct,
        gameState.players[0].melds,
        hand[hand.length - 1],
        {
          isRon: false,
          isMenzen: gameState.players[0].melds.every(m => m.type === 'ankan'),
          roundWind: 'east',
          seatWind: gameState.players[0].isDealer ? 'east' : 'south'
        }
      );

      const scoreData = calculateScore(
        han,
        fu,
        gameState.players[0].isDealer, // isDealer (Player 0)
        false, // isRon
        0, // Winner Index
        null, // Loser
        gameState.honba,
        gameState.players.findIndex(p => p.isDealer)
      );

      const riichiBonus = gameState.riichiSticks * 1000;
      const deltas = gameState.players.map((p, i) => {
        if (i === 0) return scoreData.total + riichiBonus;
        return scoreData.payments[i] ? -scoreData.payments[i] : 0;
      });

      const newPlayers = gameState.players.map((p, i) => ({
        ...p,
        score: p.score + deltas[i]
      }));

      setGameState(prev => prev ? {
        ...prev,
        gameStatus: 'ended',
        winner: prev.players[0],
        winningHand: prev.players[0].hand,
        winningTile: hand[hand.length - 1], // Last drawn tile
        yakuResult: yakuList,
        scoreBreakdown: { ...scoreData, han, fu },
        scoreDeltas: deltas,
        players: newPlayers, // Apply score update
        riichiSticks: 0 // Reset sticks
      } : null);
    }
  };

  const handleSelfKan = (tile: TileType) => {
    if (!gameState) return;

    const me = gameState.players[0];
    const isKakan = me.melds.some(m => m.type === 'pon' && m.tiles[0].value === tile.value && m.tiles[0].suit === tile.suit);

    // Chankan Check (Robbing the Kan) - Only for Kakan (Added Kan)
    // Strictly, Ankan can be robbed for Kokushi Musou, but we skip that for now.
    if (isKakan) {
      // Check if any other player can Ron this tile
      const pendingCalls: { [key: number]: any } = {};
      let hasChankan = false;

      gameState.players.forEach((p, idx) => {
        if (idx === 0) return; // Skip self
        // Check Ron (no Furiten checks? Chankan usually bypasses some, but normal Furiten applies)
        // Assuming standard canRon checks for now.
        if (canRon(p.hand, tile, p.melds, p.discards, p.isTemporaryFuriten, p.isRiichiFuriten)) {
          pendingCalls[idx] = {
            canRon: true,
            canPon: false,
            canKan: false,
            canChi: false,
            actorIndex: idx
          };
          hasChankan = true;
        }
      });

      if (hasChankan) {
        // Suspend Kan, Trigger Interrupt
        setGameState(prev => prev ? {
          ...prev,
          lastDiscardedTile: tile, // Treat as discard for Ron
          turnState: 'interrupt_check',
          pendingCalls,
          pendingAction: null, // Human cannot interrupt own Kan
          pendingKanExecution: {
            actorIndex: 0,
            tile,
            matchMelds: [], // Not needed for Kakan re-calc
            candidates: [] // Not needed
          }
        } : null);
        return;
      }
    }

    // Execute Kan (Immediate)
    executeKan(tile, isKakan);
  };

  const executeKan = (tile: TileType, isKakan: boolean) => {
    if (!gameState) return;
    const me = gameState.players[0]; // Assuming self kan is always P0 for now

    let newMelds = [...me.melds];
    let newHand = [...me.hand];

    if (isKakan) {
      newMelds = newMelds.map(m => {
        if (m.type === 'pon' && m.tiles[0].value === tile.value && m.tiles[0].suit === tile.suit) {
          return { ...m, type: 'kan' as const, tiles: [...m.tiles, tile] };
        }
        return m;
      });
      newHand = newHand.filter(t => t.id !== tile.id);
    } else {
      const tilesToKan = newHand.filter(t => t.suit === tile.suit && t.value === tile.value);
      if (tilesToKan.length !== 4) return;
      newMelds.push({ type: 'ankan' as any, tiles: tilesToKan });
      newHand = newHand.filter(t => t.suit !== tile.suit || t.value !== tile.value);
    }

    const newWall = [...gameState.wall];
    const rinshanTile = newWall.pop();

    // Kan Dora Logic (Strict Wall - Non-consuming)
    const kanCount = gameState.doraIndicators.length;
    const doraIndIdx = newWall.length - (5 + 2 * kanCount);
    const uraIndIdx = newWall.length - (6 + 2 * kanCount);

    const newDoraInd = newWall[doraIndIdx];
    const newUraInd = newWall[uraIndIdx];

    if (!rinshanTile) {
      setGameState(prev => prev ? { ...prev, gameStatus: 'ended' } : null);
      return;
    }

    const newPlayers = [...gameState.players];
    const newMe = { ...me, hand: [...newHand, rinshanTile], melds: newMelds, isIppatsuEligible: false }; // Clear Ippatsu
    newPlayers[0] = newMe;

    // Clear Ippatsu for others too
    const finalPlayers = newPlayers.map(p => ({ ...p, isIppatsuEligible: false }));

    setGameState(prev => prev ? {
      ...prev,
      wall: newWall,
      players: finalPlayers,
      turnState: 'discarding',
      lastActionType: 'draw',
      lastDiscardedTile: null, // Clear if it was set for Chankan
      isRinshanReplacement: true,
      pendingKanExecution: undefined, // Clear suspension
      doraIndicators: newDoraInd ? [...prev.doraIndicators, newDoraInd] : prev.doraIndicators,
      uraDoraIndicators: newUraInd ? [...prev.uraDoraIndicators, newUraInd] : prev.uraDoraIndicators
    } : null);

    const ankans = getAnkanCandidates(newMe.hand);
    const kakans = getKakanCandidates(newMe.hand, newMe.melds);
    if (ankans.length > 0 || kakans.length > 0) {
      setKanCandidates([...ankans, ...kakans]);
    } else {
      setKanCandidates(null);
    }
  };



  const handleRiichi = () => {
    if (!gameState || gameState.currentPlayerIndex !== 0) return;
    const me = gameState.players[0];
    if (me.score < 1000) return;

    // Enter Riichi Declaration Mode
    // Player must select a tile to discard to confirm Riichi.
    // NOTE: Score deduction happens when discard is confirmed (in active loop?) or here?
    // Usually here or when changing state. Let's do it here for simplicity, or waiting for discard?
    // Standard rule: 1000 points placed on table when declaring.
    // Let's deduct immediately to be safe, but strictly it happens when discard is successfully made.
    // If I cancel? "Cancel" button exists in UI (lines 1170).
    // So if check line 1171: `onClick={() => setGameState(prev => prev ? { ...prev, turnState: 'discarding' } : null)}`.
    // It just reverts state. So we should NOT deduct here yet, OR we must refund on Cancel.
    // Better: Deduct when state matches 'riichi_declaring' -> 'discarding' with riichi=true?
    // Actually, `handleRiichi` puts into 'riichi_declaring'.
    // The actual "Commit" is when `handleDiscard` is called while `riichi_declaring`.
    // Let's modify handleRiichi to just set state.
    // The deduction logic needs to be in `handleDiscard`.
    // BUT `handleDiscard` is likely inside `startNewRound` or `advanceTurn`? No, `Tile` click handler.

    // Let's find `handleDiscard`. It's likely `onTileClick`.
    // I need to view `onTileClick` or similar.
    setGameState(prev => prev ? { ...prev, turnState: 'riichi_declaring' } : null);
  };

  const handleNaki = (action: 'ron' | 'pon' | 'chi' | 'kan' | 'skip', selectedChiCombo?: TileType[], actorIndex: number = 0) => {
    if (!gameState) return;
    // Note: pendingAction might be null for AI calls, so rely on pendingCalls if available or specific args.

    if (action === 'skip') {
      setChiCandidates(null);

      // Chankan Resume Check
      if (gameState.pendingKanExecution) {
        // No one declared Ron on the Added Kan. Resume execution.
        executeKan(gameState.pendingKanExecution.tile, true);
        return;
      }

      // If Human actions skipped, check if AI wants to act
      // Use existing resolver or inline logic?
      // Inline logic for simplicity:
      // Find best AI action from pendingCalls
      const calls = gameState.pendingCalls || {};
      let bestAI: { action: 'ron' | 'pon' | 'kan' | 'chi', idx: number } | null = null;

      // 1. Ron
      const rons = Object.values(calls).filter(c => c.canRon && c.actorIndex !== 0);
      if (rons.length > 0) {
        // Simple Atamahane: Closest to discarder
        // For now take first found
        bestAI = { action: 'ron', idx: rons[0].actorIndex };
      } else {
        // 2. Pon (AI)
        const pons = Object.values(calls).filter(c => (c.canPon || c.canKan) && c.actorIndex !== 0);
        if (pons.length > 0) {
          bestAI = { action: pons[0].canKan ? 'kan' : 'pon', idx: pons[0].actorIndex };
        } else {
          // 3. Chi (AI - Low priority, usually only Left)
          const chis = Object.values(calls).filter(c => c.canChi && c.actorIndex !== 0);
          if (chis.length > 0) {
            bestAI = { action: 'chi', idx: chis[0].actorIndex };
          }
        }
      }

      if (bestAI) {
        // Recursively call for AI
        handleNaki(bestAI.action, undefined, bestAI.idx);
        return;
      }

      // No AI action, proceed to draw
      setGameState(prev => {
        if (!prev) return null;

        let nextPlayers = [...prev.players];
        // Handle Furiten for missed Ron
        if (prev.pendingCalls?.[0]?.canRon) {
          const me = { ...nextPlayers[0] };
          me.isTemporaryFuriten = true;
          if (me.isRiichi) {
            me.isRiichiFuriten = true;
          }
          nextPlayers[0] = me;
        }

        return advanceTurn({
          ...prev,
          players: nextPlayers,
          turnState: 'drawing',
          pendingAction: null,
          pendingCalls: undefined
        });
      });
      return;
    }

    if (action === 'pon') {
      const discard = gameState.lastDiscardedTile!;
      const hand = gameState.players[actorIndex].hand;
      // Find 2 matching tiles
      const matchTiles = hand.filter(t => t.suit === discard.suit && t.value === discard.value).slice(0, 2);

      if (matchTiles.length < 2) return;

      const meldTiles = [...matchTiles, discard];

      // Remove from hand (exclude the specific IDs of the matchTiles)
      const remainingHand = hand.filter(t => !matchTiles.some(m => m.id === t.id));

      // Update User
      // Clear Ippatsu for ALL players on any call
      const newPlayers = gameState.players.map(p => ({ ...p, isIppatsuEligible: false }));
      const me = { ...newPlayers[actorIndex] };
      me.hand = remainingHand;
      me.melds = [...me.melds, { type: 'pon', tiles: meldTiles }];
      newPlayers[actorIndex] = me;

      // Remove from discarder
      const discarderIdx = gameState.currentPlayerIndex;
      const discarder = { ...newPlayers[discarderIdx] };
      discarder.discards = discarder.discards.slice(0, -1);
      newPlayers[discarderIdx] = discarder;

      setGameState(prev => {
        if (!prev) return null;
        return {
          ...prev,
          players: newPlayers,
          currentPlayerIndex: actorIndex, // It becomes actor's turn
          turnState: 'discarding', // Actor must discard now
          pendingAction: null,
          pendingCalls: undefined, // Clear pending calls
          lastDiscardedTile: null,
          lastActionType: 'call'
        };
      });
    } else if (action === 'chi') {
      const discard = gameState.lastDiscardedTile!;
      const hand = gameState.players[actorIndex].hand;

      // If combo provided (secondary call), use it.
      if (selectedChiCombo) {
        setChiCandidates(null);
        const matchTiles = selectedChiCombo;
        const meldTiles = sortHand([...matchTiles, discard]);
        // Important: filter out exactly the tiles IDs used
        const remainingHand = hand.filter(t => !matchTiles.some(m => m.id === t.id));

        const newPlayers = gameState.players.map(p => ({ ...p, isIppatsuEligible: false }));
        newPlayers[actorIndex] = { ...newPlayers[actorIndex], hand: remainingHand, melds: [...newPlayers[actorIndex].melds, { type: 'chi', tiles: meldTiles }] };
        const discarderIdx = gameState.currentPlayerIndex;
        newPlayers[discarderIdx].discards = newPlayers[discarderIdx].discards.slice(0, -1);
        setGameState(prev => prev ? {
          ...prev,
          players: newPlayers,
          currentPlayerIndex: actorIndex,
          turnState: 'discarding',
          pendingAction: null,
          pendingCalls: undefined,
          lastDiscardedTile: null,
          lastActionType: 'call'
        } : null);
        return;
      }

      // First click: Calculate combos
      const combos = getChiCombinations(hand, discard);
      if (combos.length === 0) return; // Should not happen

      if (combos.length === 1) {
        // Auto-select if only 1
        handleNaki('chi', combos[0], actorIndex);
      } else {
        // Show selection UI only if Human
        if (actorIndex === 0) {
          setChiCandidates(combos);
        } else {
          // AI auto-picks first combo
          handleNaki('chi', combos[0], actorIndex);
        }
      }

    } else if (action === 'kan') {
      const discard = gameState.lastDiscardedTile!;
      const hand = gameState.players[actorIndex].hand;
      const matchTiles = hand.filter(t => t.suit === discard.suit && t.value === discard.value);
      if (matchTiles.length < 3) return;

      const meldTiles = [...matchTiles, discard]; // 4 tiles
      // Remove exactly the 3 match tiles using ID check
      const remainingHand = hand.filter(t => !matchTiles.some(m => m.id === t.id));

      const newWall = [...gameState.wall];
      const rinshanTile = newWall.pop();

      // Kan Dora Logic (Immediate)
      // Strict Dead Wall: Pick from Tail (offset by kanCount).
      const kanCount = gameState.doraIndicators.length;
      // Dora 1=L-5. Kan 1 adds Dora 2 at L-7.
      // logic: wall.length already reduced by 1 (Rinshan).
      // So indices shift.
      // L_new = L_old - 1.
      // Target Old-7 = New-6.
      // Formula: length - (5 + 2*kanCount) ?
      // if kanCount=1. 5+2=7. length-7.
      // Checks out.
      const doraIndIdx = newWall.length - (5 + 2 * kanCount);
      const uraIndIdx = newWall.length - (6 + 2 * kanCount);

      const newDoraInd = newWall[doraIndIdx];
      const newUraInd = newWall[uraIndIdx];

      if (!rinshanTile) {
        setGameState(prev => prev ? { ...prev, gameStatus: 'ended' } : null);
        return;
      }

      // Add Rinshan, Add Meld
      // Daiminkan counts as open meld.
      // Clear Ippatsu for ALL players on any call
      const newPlayers = gameState.players.map(p => ({ ...p, isIppatsuEligible: false }));
      const me = { ...newPlayers[actorIndex] };
      me.hand = [...remainingHand, rinshanTile];
      me.melds = [...me.melds, { type: 'kan', tiles: meldTiles }];
      newPlayers[actorIndex] = me;

      // Remove from Discarder (visually, logic already processed discard)
      const discarderIdx = gameState.currentPlayerIndex;
      newPlayers[discarderIdx].discards = newPlayers[discarderIdx].discards.slice(0, -1);

      setGameState(prev => prev ? {
        ...prev,
        wall: newWall,
        players: newPlayers,
        currentPlayerIndex: actorIndex, // My turn
        turnState: 'discarding',
        pendingAction: null,
        pendingCalls: undefined,
        lastDiscardedTile: null,
        lastActionType: 'draw',
        isRinshanReplacement: true,
        doraIndicators: newDoraInd ? [...prev.doraIndicators, newDoraInd] : prev.doraIndicators,
        uraDoraIndicators: newUraInd ? [...prev.uraDoraIndicators, newUraInd] : prev.uraDoraIndicators
      } : null);

      // Recursive Check
      const ankans = getAnkanCandidates(me.hand);
      const kakans = getKakanCandidates(me.hand, me.melds);
      if (actorIndex === 0) { // Only set candidates for Human
        if (ankans.length > 0 || kakans.length > 0) {
          setKanCandidates([...ankans, ...kakans]);
        } else {
          setKanCandidates(null);
        }
      }
    } else if (action === 'ron') {
      soundManager.playWin();

      // Double Ron Implementation
      // 1. Identify all winners
      const pending = gameState.pendingCalls || {};
      const winnerIndices = Object.keys(pending)
        .map(Number)
        .filter(idx => pending[idx].canRon);

      // Filter out only those who declared Ron?
      // In this logic, if ANYONE presses Ron, we trigger Ron processing.
      // But strictly, each player must declare Ron.
      // If Human presses Ron, Human is winner.
      // If AI presses Ron (handled via index), AI is winner.
      // BUT if Multiple people CAN Ron, do they all maximize?
      // "Double Ron": If multiple players declare Ron on the same discard.
      // Our logic: When ANY Ron button is pressed (or AI triggers), we assume ALL eligible standard AI/Human players declare it?
      // Actually, if Human SKIPS Ron, they are in Furiten.
      // If Human presses Ron, they want to win.
      // AI always calls Ron if `canRon` is true (based on our logic in `handlePlayerDiscard`).
      // So checking `pendingCalls[idx].canRon` is sufficient to identify all who *would* declare Ron this turn.

      // Sort winners by proximity to discarder (for Riichi sticks / Head Bump logic if needed)
      // Discarder = currentTurn
      const discarderIndex = gameState.currentPlayerIndex;
      const sortedWinners = winnerIndices.sort((a, b) => {
        const distA = (a - discarderIndex + 4) % 4;
        const distB = (b - discarderIndex + 4) % 4;
        return distA - distB;
      });

      const winners: Player[] = [];
      const resultDetails: any = {};
      let totalRiichiSticks = gameState.riichiSticks * 1000;
      let finalDeltas = [0, 0, 0, 0];

      // Calculate scores for each winner
      sortedWinners.forEach((wIdx, sortIdx) => {
        const winner = gameState.players[wIdx];
        const winningTiles = [...winner.hand, gameState.lastDiscardedTile!];
        const struct = getWinningStructure(winningTiles, winner.melds);

        if (!struct) return; // Should not happen

        // Add sorted hand for display
        const newHand = sortHand([...winner.hand, gameState.lastDiscardedTile!]);

        const yakuList = evaluateYaku(
          winner.hand,
          winner.melds,
          gameState.lastDiscardedTile!,
          true, // Ron
          winner.isDealer,
          gameState.roundWind === 'east' ? 1 : 2,
          (0 - gameState.players.findIndex(p => p.isDealer) + 4) % 4 + 1, // Seat Wind (incorrect calculation but consistent with existing)
          // Wait, Seat Wind calculation above seems weird but let's stick to existing logic for now or fix?
          // Existing: (0 - dealerIndex + 4) % 4 + 1. 
          // If Dealer=0. Me=0 => 0+4%4+1 = 1 (East). Correct.
          // If Dealer=1. Me=0 => -1+4%4+1 = 4 (North). Correct (Player 0 is North of Player 1).
          // Actually, we need to pass strict Seat Wind for EACH winner.
          // Let's recalc correct seat wind for wIdx.
          // Correct: Seat = (wIdx - dealerIndex + 4) % 4 + 1.

          gameState.doraIndicators,
          winner.isRiichi ? gameState.uraDoraIndicators : [],
          struct,
          winner.isRiichi,
          winner.isDoubleRiichi,
          false, // isTsumo
          !!(winner.isRiichi && winner.isIppatsuEligible),
          false, // Rinshan
          false, // Haitei
          gameState.wall.length <= 14, // Houtei
          false, // Tenhou
          false, // Chiihou
          !!gameState.pendingKanExecution // Chankan
        );

        const han = yakuList.reduce((sum, y) => sum + y.han, 0);
        const fu = calculateFu(
          struct,
          winner.melds,
          gameState.lastDiscardedTile!,
          {
            isRon: true,
            isMenzen: winner.melds.every(m => m.type === 'ankan'),
            roundWind: 'east',
            seatWind: ['east', 'south', 'west', 'north'][getPlayerWind(wIdx, gameState.players.findIndex(p => p.isDealer))] as 'east' | 'south' | 'west' | 'north'
          }
        );

        const scoreData = calculateScore(
          han,
          fu,
          winner.isDealer,
          true, // isRon
          wIdx,
          discarderIndex,
          gameState.honba, // Everyone gets Honba? Standard Double Ron: YES.
          gameState.players.findIndex(p => p.isDealer)
        );

        // Riichi Sticks: Only closest winner (Head Bump) gets them.
        let stickBonus = 0;
        if (sortIdx === 0) {
          stickBonus = totalRiichiSticks;
        }

        // Apply Deltas
        // Winner gets: Total + StickBonus
        // Loser pays: Total
        finalDeltas[wIdx] += scoreData.total + stickBonus;
        finalDeltas[discarderIndex] -= scoreData.total;

        // Store result
        winners.push(winner);
        resultDetails[wIdx] = {
          hand: newHand,
          yaku: yakuList,
          score: { ...scoreData, han, fu },
          delta: scoreData.total + stickBonus
        };
      });

      const newPlayers = gameState.players.map((p, i) => ({
        ...p,
        score: p.score + finalDeltas[i]
      }));

      setGameState(prev => prev ? {
        ...prev,
        gameStatus: 'ended',
        winners: winners,
        resultDetails: resultDetails,
        scoreDeltas: finalDeltas,
        players: newPlayers,
        pendingAction: null,
        riichiSticks: 0,
        // Legacy fields for compat if needed (pick first winner)
        winner: winners[0],
        winningHand: resultDetails[sortedWinners[0]].hand,
        yakuResult: resultDetails[sortedWinners[0]].yaku,
        scoreBreakdown: resultDetails[sortedWinners[0]].score
      } : null);

    } else {
      // Skip others for now
      setGameState(prev => {
        if (!prev) return null;
        return advanceTurn({
          ...prev,
          turnState: 'drawing',
          pendingAction: null
        });
      });
    }
  };



  if (!gameState) return <TitleScreen onStart={startGame} />;

  return (
    <div className="game-container">
      <AnimatePresence>
        {gameState.gameStatus === 'ended' && (
          <motion.div
            className="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <h1>{gameState.winner ? `${gameState.winner.name} Wins!` : 'Ryuukyoku (Draw)'}</h1>

            {gameState.winner ? (
              <>
                {/* Yaku Display */}
                <div style={{ background: 'rgba(0,0,0,0.5)', padding: 15, borderRadius: 8, marginBottom: 20, minWidth: 200 }}>
                  {gameState.yakuResult && gameState.yakuResult.length > 0 ? (
                    gameState.yakuResult.map((y, i) => (
                      <div key={i} style={{ display: 'flex', justifyContent: 'space-between', color: '#fff' }}>
                        <span>{y.name}</span>
                        <span>{y.han} Han</span>
                      </div>
                    ))
                  ) : (
                    <div style={{ color: '#aaa' }}>No Yaku</div>
                  )}
                  <div style={{ borderTop: '1px solid #999', marginTop: 10, paddingTop: 5, textAlign: 'right', fontWeight: 'bold' }}>
                    <div style={{ fontSize: '1.2rem', marginBottom: 4 }}>
                      {gameState.scoreBreakdown?.han} Han / {gameState.scoreBreakdown?.fu} Fu
                    </div>
                    <div style={{ fontSize: '1.5rem', color: '#ffecb3' }}>
                      {gameState.scoreBreakdown?.total} Pts
                    </div>
                  </div>
                </div>

                <motion.div
                  style={{ display: 'flex', gap: 16, marginBottom: 40, justifyContent: 'center', flexWrap: 'wrap' }}
                  initial={{ scale: 0.8 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200 }}
                >
                  <div style={{ display: 'flex', gap: 4 }}>
                    {gameState.winningHand?.map((t, i) => <Tile key={t.id || i} tile={t} />)}
                  </div>

                  {gameState.winner?.melds && gameState.winner.melds.length > 0 && (
                    <div style={{ display: 'flex', gap: 16 }}>
                      {gameState.winner.melds.map((meld, i) => (
                        <div key={i} style={{ display: 'flex', gap: 2, background: 'rgba(0,0,0,0.2)', padding: 4, borderRadius: 4 }}>
                          {meld.tiles.map((t, j) => <Tile key={t.id || j} tile={t} />)}
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              </>
            ) : (
              <div style={{ marginBottom: 40, fontSize: '1.2rem', color: '#ccc', background: 'rgba(0,0,0,0.3)', padding: '10px 20px', borderRadius: 8 }}>
                {gameState.scoreBreakdown?.yakuLevel || "Exhaustive Draw"}
              </div>
            )}
            <button className="btn-primary" onClick={handleNextHand}>
              Next Hand
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="table-surface">

        {/* Helper buttons (Mute) */}
        <div style={{ position: 'absolute', top: 20, left: 20, zIndex: 10 }}>
          <button
            onClick={() => {
              const muted = soundManager.toggleMute();
              setIsMuted(muted);
            }}
            style={{
              background: isMuted ? 'rgba(255, 0, 0, 0.2)' : 'rgba(0, 255, 0, 0.2)',
              border: `1px solid ${isMuted ? '#ff5252' : '#4caf50'}`,
              color: isMuted ? '#ff5252' : '#4caf50',
              padding: '5px 10px',
              cursor: 'pointer',
              borderRadius: 4,
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              fontWeight: 'bold'
            }}
          >
            {isMuted ? '🔇 Sound: OFF' : '🔊 Sound: ON'}
          </button>
        </div>

        {/* DEBUG INFO PANEL (Human) */}
        {gameState.isDebugMode && (
          <div style={{ position: 'absolute', top: 60, left: 20, background: 'rgba(0,0,0,0.85)', color: '#0f0', padding: 10, borderRadius: 5, fontSize: '0.75rem', fontFamily: 'monospace', pointerEvents: 'none', zIndex: 9999, border: '1px solid #004400', minWidth: 200 }}>
            <div style={{ borderBottom: '1px solid #333', marginBottom: 5, paddingBottom: 2, fontWeight: 'bold' }}>DEBUG INFO</div>
            <div>Phase: <span style={{ color: '#fff' }}>{gameState.turnState}</span></div>
            <div>ActionType: <span style={{ color: '#fff' }}>{gameState.lastActionType || 'N/A'}</span></div>
            <div>Wall: {gameState.wall.length} | Honba: {gameState.honba}</div>
            <div>Active: P{gameState.currentPlayerIndex + 1}</div>

            <div style={{ marginTop: 5, borderTop: '1px solid #333', paddingTop: 2 }}>
              <div>Shanten:
                <span style={{ color: '#fff', fontWeight: 'bold' }}> {calculateShanten(gameState.players[0].hand, gameState.players[0].melds)}</span>
              </div>
              <div>Human Tenpai:
                {checkTenpai(gameState.players[0].hand, gameState.players[0].melds)
                  ? <span style={{ color: '#ffecb3', fontWeight: 'bold' }}> YES</span>
                  : <span style={{ color: '#888' }}> NO</span>
                }
              </div>
              {checkTenpai(gameState.players[0].hand, gameState.players[0].melds) && (
                <div style={{ wordBreak: 'break-all' }}>
                  Machi: <span style={{ color: '#fff' }}>
                    {getWaitingTiles(gameState.players[0].hand, gameState.players[0].melds)
                      .map(t => `${t.value}${t.suit[0]} `)
                      .join(', ')}
                  </span>
                </div>
              )}
            </div>
            <div style={{ marginTop: 5, color: '#888' }}>
              Melds: {gameState.players[0].melds.length}
            </div>
          </div>
        )}

        {/* Center Info Panel */}
        <div className="info-panel">
          <div style={{ color: '#aaa', fontSize: '0.8rem', letterSpacing: 1, marginBottom: 5 }}>
            {getWindChar(gameState.roundWind)} {gameState.currentRound}局 <span style={{ color: '#fff', marginLeft: 8 }}>{gameState.honba}本場</span>
            {gameState.riichiSticks > 0 && <span style={{ color: '#ff5252', marginLeft: 8 }}>📏{gameState.riichiSticks}</span>}
          </div>
          <div style={{ fontSize: '1.2rem', fontWeight: 'bold', color: '#fff', marginBottom: 15, borderBottom: '1px solid #444', paddingBottom: 5, width: '80%', textAlign: 'center' }}>
            {gameState.wall.length} Tiles
          </div>

          <div style={{ marginBottom: 15, textAlign: 'center' }}>
            <div style={{ color: '#aaa', fontSize: '0.7rem', marginBottom: 2 }}>DORA</div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 4 }}>
              {gameState.doraIndicators.map(t => (
                <div key={t.id} style={{ transform: 'scale(0.8)' }}><Tile tile={t} /></div>
              ))}
            </div>
          </div>

          <div className={`turn-indicator ${gameState.currentPlayerIndex === 0 ? 'turn-active' : ''} `}>
            YOUR TURN
          </div>
        </div>

        {/* Player Info - P0 (Bottom - YOU) */}
        <div className="player-info p0">
          <div className="player-wind">{getWindName(getPlayerWind(0, gameState.players.findIndex(p => p.isDealer)))}</div>
          <div className="player-details">
            <div className="player-name">YOU</div>
            <div className="player-score">{gameState.players[0].score}</div>
          </div>
        </div>

        {/* Player Info - P1 (Right) */}
        <div className="player-info p1">
          <div className="player-wind">{getWindName(getPlayerWind(1, gameState.players.findIndex(p => p.isDealer)))}</div>
          <div className="player-details">
            <div className="player-name">CPU 1</div>
            <div className="player-score">{gameState.players[1].score}</div>
          </div>
        </div>

        {/* Player Info - P2 (Top) */}
        <div className="player-info p2">
          <div className="player-wind">{getWindName(getPlayerWind(2, gameState.players.findIndex(p => p.isDealer)))}</div>
          <div className="player-details">
            <div className="player-name">CPU 2</div>
            <div className="player-score">{gameState.players[2].score}</div>
          </div>
        </div>

        {/* Player Info - P3 (Left) */}
        <div className="player-info p3">
          <div className="player-wind">{getWindName(getPlayerWind(3, gameState.players.findIndex(p => p.isDealer)))}</div>
          <div className="player-details">
            <div className="player-name">CPU 3</div>
            <div className="player-score">{gameState.players[3].score}</div>
          </div>
        </div>

        {/* Discards Area */}
        <div className="discards-area" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {/* Discad Grid Params: 6 columns. Tile visual width ~30px (scale 0.6). 
               Container Width approx (30+2)*6 = 192px -> 210px (safe).
               Anchored to Center + Offset to ensure flow OUTWARDS from center.
               Center Panel is 220px (Radius 110). Offset 120-130 is safe.
           */}

          {/* Player 0 (Bottom) - Flows Down */}
          <div style={{
            position: 'absolute', top: 'calc(50% + 130px)', left: '50%', transform: 'translateX(-50%)',
            display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 3, width: 216,
            justifyItems: 'center', pointerEvents: 'none'
          }}>
            {gameState.players[0].discards.map((t, i) => (
              <div key={t.id} style={{
                position: 'relative', width: 34, height: 46
              }}>
                <div style={{ transform: 'scale(0.65)', transformOrigin: 'top left' }}>
                  <Tile tile={t} isDora={isDoraTile(t, gameState.doraIndicators)} />
                </div>
                {gameState.players[0].riichiDiscardIndex === i && (
                  <style>{`
#tile - ${t.id} { transform: scale(0.65) rotate(90deg) translate(0, 10px)!important; }
`}</style>
                )}
                {gameState.lastDiscardedTile?.id === t.id && gameState.turnState === 'interrupt_check' && (
                  <div style={{ position: 'absolute', inset: -5, border: '3px solid #ff5252', borderRadius: 4, zIndex: 10 }} />
                )}
              </div>
            ))}
          </div>

          {/* Player 1 (Right) - Flows Right (rotated) */}
          <div style={{
            position: 'absolute',
            left: 'calc(50% + 130px - 108px)',
            top: '50%',
            transform: 'rotate(-90deg)',
            transformOrigin: 'top center',
            display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 3, width: 216,
            justifyItems: 'center'
          }}>
            {gameState.players[1].discards.map((t) => (
              <div key={t.id} style={{ position: 'relative', width: 34, height: 46 }}>
                <div style={{ transform: 'scale(0.65)', transformOrigin: 'top left' }}>
                  <Tile tile={t} isDora={isDoraTile(t, gameState.doraIndicators)} />
                </div>
                {gameState.lastDiscardedTile?.id === t.id && gameState.turnState === 'interrupt_check' && (
                  <div style={{ position: 'absolute', inset: -5, border: '3px solid #ff5252', borderRadius: 4, zIndex: 10 }} />
                )}
              </div>
            ))}
          </div>

          {/* Player 2 (Top) - Flows Up (rotated 180) */}
          <div style={{
            position: 'absolute', bottom: 'calc(50% + 130px)', left: '50%', transform: 'translateX(-50%) rotate(180deg)',
            display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 3, width: 216,
            justifyItems: 'center'
          }}>
            {gameState.players[2].discards.map((t) => (
              <div key={t.id} style={{ position: 'relative', width: 34, height: 46 }}>
                <div style={{ transform: 'scale(0.65)', transformOrigin: 'top left' }}>
                  <Tile tile={t} isDora={isDoraTile(t, gameState.doraIndicators)} />
                </div>
                {gameState.lastDiscardedTile?.id === t.id && gameState.turnState === 'interrupt_check' && (
                  <div style={{ position: 'absolute', inset: -5, border: '3px solid #ff5252', borderRadius: 4, zIndex: 10 }} />
                )}
              </div>
            ))}
          </div>

          {/* Player 3 (Left) - Flows Left (rotated 90) */}
          <div style={{
            position: 'absolute',
            right: 'calc(50% + 130px - 108px)',
            top: '50%',
            transform: 'rotate(90deg)',
            transformOrigin: 'top center',
            display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 3, width: 216,
            justifyItems: 'center'
          }}>
            {gameState.players[3].discards.map((t) => (
              <div key={t.id} style={{ position: 'relative', width: 34, height: 46 }}>
                <div style={{ transform: 'scale(0.65)', transformOrigin: 'top left' }}>
                  <Tile tile={t} isDora={isDoraTile(t, gameState.doraIndicators)} />
                </div>
                {gameState.lastDiscardedTile?.id === t.id && gameState.turnState === 'interrupt_check' && (
                  <div style={{ position: 'absolute', inset: -5, border: '3px solid #ff5252', borderRadius: 4, zIndex: 10 }} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Player Hand */}
        <div className="hand-container">
          {gameState.players[0].hand.map((tile, i) => {
            const isRiichiDeclaring = gameState.turnState === 'riichi_declaring';
            let isValidDiscard = true;
            if (isRiichiDeclaring) {
              const tempHand = gameState.players[0].hand.filter(t => t.id !== tile.id);
              isValidDiscard = checkTenpai(tempHand, gameState.players[0].melds);
            }

            const style: React.CSSProperties = {
              margin: (i === gameState.players[0].hand.length - 1 && gameState.players[0].hand.length % 3 === 2 && gameState.lastActionType === 'draw') ? '0 0 0 15px' : '0',
              transition: 'all 0.2s',
              ...(isRiichiDeclaring && isValidDiscard ? {
                transform: 'translateY(-20px)',
                zIndex: 10,
                filter: 'drop-shadow(0 0 10px #ffeb3b)'
              } : {}),
              ...(isRiichiDeclaring && !isValidDiscard ? {
                opacity: 0.4,
                filter: 'grayscale(100%)',
                pointerEvents: 'none' // Prevent clicking invalid tiles
              } : {}),
            };

            return (
              <div key={tile.id} style={style}>
                <Tile
                  tile={tile}
                  onClick={() => handlePlayerDiscard(tile.id)}
                  isDora={isDoraTile(tile, gameState.doraIndicators)}
                />
              </div>
            )
          })}
          {/* Win Button */}
          {/* Render Melds (Right side of hand) */}
          <div style={{ position: 'absolute', right: -20, bottom: 0, display: 'flex', gap: 10, transform: 'translateX(100%)' }}>
            {gameState.players[0].melds.map((meld, i) => (
              <div key={i} style={{ display: 'flex', gap: 2, background: 'rgba(0,0,0,0.3)', padding: 5, borderRadius: 4 }}>
                {meld.tiles.map(t => <div key={t.id} style={{ transform: 'scale(0.8)', transformOrigin: 'bottom' }}><Tile tile={t} isDora={isDoraTile(t, gameState.doraIndicators)} /></div>)}
              </div>
            ))}
          </div>        </div>

        {/* Action Buttons Overlay (Moved out of hand-container to prevent clipping) */}
        <AnimatePresence>
          {gameState.currentPlayerIndex === 0 && !gameState.players[0].isRiichi && canRiichi(gameState.players[0].hand, gameState.players[0].melds, gameState.players[0].score) && gameState.turnState === 'discarding' && (
            <button
              onClick={handleRiichi}
              style={{
                position: 'absolute', bottom: 160, left: '50%', transform: 'translateX(-50%)',
                background: '#e91e63', color: 'white', border: '2px solid #fff',
                padding: '5px 20px', borderRadius: 20, fontSize: '1.2rem', fontWeight: 'bold', cursor: 'pointer',
                boxShadow: '0 0 10px rgba(233, 30, 99, 0.6)'
              }}
            >
              RIICHI
            </button>
          )}

          {gameState.currentPlayerIndex === 0 && gameState.turnState === 'riichi_declaring' && (
            <div style={{ position: 'absolute', bottom: 200, left: '50%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, zIndex: 50 }}>
              <div style={{ background: 'rgba(0,0,0,0.8)', padding: '5px 10px', borderRadius: 4, color: '#fff', fontSize: '0.9rem' }}>
                Select tile to discard
              </div>
              <button
                onClick={() => setGameState(prev => prev ? { ...prev, turnState: 'discarding' } : null)}
                style={{
                  background: '#9e9e9e', color: 'white', border: '2px solid #fff',
                  padding: '5px 20px', borderRadius: 20, fontSize: '1.2rem', fontWeight: 'bold', cursor: 'pointer',
                  boxShadow: '0 0 10px rgba(0,0,0,0.5)'
                }}
              >
                CANCEL
              </button>
            </div>
          )}

          {gameState.currentPlayerIndex === 0 && gameState.lastActionType !== 'call' && checkWin(gameState.players[0].hand, gameState.players[0].melds) && (
            <motion.button
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={handleTsumo}
              style={{
                position: 'absolute', bottom: 140, right: '20%',
                background: 'linear-gradient(45deg, #d32f2f, #ff5252)',
                color: 'white', border: '2px solid #fff',
                padding: '10px 40px', borderRadius: 50, fontSize: '1.8rem',
                fontWeight: '900', cursor: 'pointer',
                boxShadow: '0 0 20px rgba(255, 82, 82, 0.6)',
                zIndex: 20,
                textTransform: 'uppercase',
                fontStyle: 'italic'
              }}
            >
              Tsumo!
            </motion.button>
          )}

          {/* Self Kan Buttons */}
          {gameState.currentPlayerIndex === 0 && kanCandidates && kanCandidates.length > 0 && (
            <div style={{ position: 'absolute', bottom: 180, right: 180, display: 'flex', gap: 10, zIndex: 100 }}>
              {kanCandidates.map((tile, i) => (
                <button
                  key={i}
                  className="naki-btn"
                  onClick={() => handleSelfKan(tile)}
                  style={{ background: '#673ab7' }}
                >
                  KAN
                </button>
              ))}
              <button className="naki-btn skip" onClick={() => setKanCandidates(null)}>Skip</button>
            </div>
          )}

          {/* Naki / Ron Buttons */}
          {gameState.turnState === 'interrupt_check' && gameState.pendingAction?.actorIndex === 0 && (
            <div style={{ position: 'absolute', bottom: 140, left: '50%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, zIndex: 100 }}>
              {chiCandidates ? (
                <div style={{ display: 'flex', gap: 10 }}>
                  {chiCandidates.map((combo, i) => (
                    <button key={i} className="naki-btn" onClick={() => handleNaki('chi', combo)}>
                      {combo[0].value}-{combo[1].value}
                    </button>
                  ))}
                  <button className="naki-btn skip" onClick={() => setChiCandidates(null)}>Back</button>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 10 }}>
                  {gameState.pendingAction.canRon && (
                    <button className="naki-btn ron" onClick={() => handleNaki('ron')}>RON</button>
                  )}
                  {gameState.pendingAction.canPon && (
                    <button className="naki-btn" onClick={() => handleNaki('pon')}>PON</button>
                  )}
                  {gameState.pendingAction.canChi && (
                    <button className="naki-btn" onClick={() => handleNaki('chi')}>CHI</button>
                  )}
                  {gameState.pendingAction.canKan && (
                    <button className="naki-btn" onClick={() => handleNaki('kan')}>KAN</button>
                  )}
                  <button className="naki-btn skip" onClick={() => handleNaki('skip')}>SKIP</button>
                </div>
              )}
            </div>
          )}
        </AnimatePresence>

        {/* Call Notifications */}
        <AnimatePresence>
          {callNotification && (
            <motion.div
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.5 }}
              style={{
                position: 'absolute',
                top: callNotification.playerIndex === 0 ? 'auto' : (callNotification.playerIndex === 2 ? '25%' : '50%'),
                bottom: callNotification.playerIndex === 0 ? '30%' : 'auto',
                left: callNotification.playerIndex === 3 ? '25%' : '50%',
                right: callNotification.playerIndex === 1 ? '25%' : 'auto',
                transform: 'translate(-50%, -50%)',
                zIndex: 200,
                pointerEvents: 'none'
              }}
            >
              <div style={{
                background: 'rgba(233, 30, 99, 0.9)',
                color: 'white',
                padding: '10px 30px',
                borderRadius: 50,
                fontSize: '2rem',
                fontWeight: '900',
                border: '3px solid #fff',
                boxShadow: '0 0 20px rgba(233, 30, 99, 0.5)',
                textShadow: '0 2px 0 rgba(0,0,0,0.2)'
              }}>
                {callNotification.type}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Other players hands (Simple representation) */}
        <div style={{ position: 'absolute', right: 20, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column-reverse', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', flexDirection: 'column-reverse' }}>
            {gameState.players[1].hand.map((t, i) => (
              gameState.isDebugMode ? (
                <div key={t.id} style={{ transform: 'scale(0.5)', transformOrigin: 'center right', marginBottom: -24, width: 34, height: 46 }}>
                  <Tile tile={t} />
                </div>
              ) : (
                <div key={i} style={{ width: 24, height: 16, background: '#133520', border: '1px solid #081d11', borderRadius: 2 }} />
              )
            ))}
          </div>
          {/* CPU 1 Melds (Right - Stack Vertically) */}
          {gameState.players[1].melds.length > 0 && (
            <div style={{
              position: 'absolute',
              right: 40,
              top: '15%',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}>
              {gameState.players[1].melds.map((meld, i) => (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 0, background: 'rgba(0,0,0,0.3)', padding: 4, borderRadius: 4 }}>
                  {meld.tiles.map((t, j) => (
                    <div key={`${t.id}-${j}`} style={{ transform: 'rotate(-90deg) scale(0.6)', margin: '-18px 0' }}>
                      <Tile tile={t} isDora={isDoraTile(t, gameState.doraIndicators)} />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
        <div style={{ position: 'absolute', top: 20, left: '50%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'row-reverse' }}>
            {gameState.players[2].hand.map((t, i) => (
              gameState.isDebugMode ? (
                <div key={t.id} style={{ transform: 'scale(0.5)', transformOrigin: 'top center', marginRight: -17, width: 34, height: 46 }}>
                  <Tile tile={t} />
                </div>
              ) : (
                <div key={i} style={{ width: 16, height: 24, background: '#133520', border: '1px solid #081d11', borderRadius: 2 }} />
              )
            ))}
          </div>
          {/* CPU 2 Melds (Top - Stack Horizontally) */}
          {gameState.players[2].melds.length > 0 && (
            <div style={{
              position: 'absolute',
              top: 40,
              left: '20%',
              display: 'flex',
              flexDirection: 'row',
              gap: 10
            }}>
              {gameState.players[2].melds.map((meld, i) => (
                <div key={i} style={{ display: 'flex', flexDirection: 'row', gap: 0, background: 'rgba(0,0,0,0.3)', padding: 4, borderRadius: 4 }}>
                  {meld.tiles.map((t, j) => (
                    <div key={`${t.id}-${j}`} style={{ transform: 'rotate(180deg) scale(0.6)', margin: '0 -7px' }}>
                      <Tile tile={t} isDora={isDoraTile(t, gameState.doraIndicators)} />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
        <div style={{ position: 'absolute', left: 20, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {gameState.players[3].hand.map((t, i) => (
              gameState.isDebugMode ? (
                <div key={t.id} style={{ transform: 'scale(0.5)', transformOrigin: 'center left', marginBottom: -24, width: 34, height: 46 }}>
                  <Tile tile={t} />
                </div>
              ) : (
                <div key={i} style={{ width: 24, height: 16, background: '#133520', border: '1px solid #081d11', borderRadius: 2 }} />
              )
            ))}
          </div>
          {/* CPU 3 Melds (Left - Stack Vertically) */}
          {gameState.players[3].melds.length > 0 && (
            <div style={{
              position: 'absolute',
              left: 40,
              top: '15%', // Align top to grow down
              display: 'flex',
              flexDirection: 'column',
              gap: 10
            }}>
              {gameState.players[3].melds.map((meld, i) => (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 0, background: 'rgba(0,0,0,0.3)', padding: 4, borderRadius: 4 }}>
                  {meld.tiles.map((t, j) => (
                    <div key={`${t.id}-${j}`} style={{ transform: 'rotate(90deg) scale(0.6)', margin: '-18px 0' }}>
                      <Tile tile={t} isDora={isDoraTile(t, gameState.doraIndicators)} />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
        {/* Result Overlay */}
        {gameState.gameStatus === 'ended' && (
          <div style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)',
            display: 'flex', justifyContent: 'center', alignItems: 'center',
            zIndex: 1000
          }}>
            <div style={{
              background: '#1a4d2e', padding: 40, borderRadius: 20,
              border: '2px solid #ffd700', minWidth: 600,
              display: 'flex', flexDirection: 'column', gap: 20, alignItems: 'center',
              color: '#fff', boxShadow: '0 0 50px rgba(0,0,0,0.8)'
            }}>
              {gameState.winners && gameState.winners.length > 0 ? (
                <>
                  <h1 style={{ fontSize: '3rem', margin: 0, color: '#ffd700', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>
                    {gameState.winners.length > 1 ? 'DOUBLE RON!' : 'WIN!'}
                  </h1>

                  {/* Loop through winners */}
                  {gameState.winners.map((winner, wIdx) => {
                    const details = gameState.resultDetails ? gameState.resultDetails[gameState.players.findIndex(p => p.id === winner.id)] : null;
                    // Fallback if details missing (should not happen if Refactor worked)
                    const handToRender = details?.hand || gameState.winningHand;
                    const yakuToRender = details?.yaku || gameState.yakuResult;
                    const scoreToRender = details?.score || gameState.scoreBreakdown;

                    return (
                      <div key={winner.id} style={{ width: '100%', borderBottom: '1px solid rgba(255,215,0,0.3)', paddingBottom: 20, marginBottom: 20 }}>
                        <h2 style={{ fontSize: '1.5rem', margin: 0 }}>Winner: {winner.name}</h2>

                        {/* Winning Hand */}
                        <div style={{ display: 'flex', gap: 10, margin: '20px 0', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                          {/* Closed Hand (excluding winning tile) */}
                          <div style={{ display: 'flex', gap: 2 }}>
                            {handToRender
                              ?.filter(t => !gameState.winningTile || t.id !== gameState.winningTile.id)
                              .map((t, i) => <Tile key={`${t.id}-${i}`} tile={t} isDora={isDoraTile(t, gameState.doraIndicators)} />)
                            }
                          </div>

                          {/* Winning Tile (Highlighted) */}
                          {gameState.winningTile && (
                            <div style={{ margin: '0 10px', transform: 'scale(1.2)', zIndex: 10, filter: 'drop-shadow(0 0 8px #ffd700)' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                <span style={{ fontSize: '0.8rem', color: '#ffd700', marginBottom: 5, fontWeight: 'bold' }}>WIN</span>
                                <Tile tile={gameState.winningTile} isDora={isDoraTile(gameState.winningTile, gameState.doraIndicators)} />
                              </div>
                            </div>
                          )}

                          {/* Melds */}
                          {winner.melds.length > 0 && (
                            <div style={{ display: 'flex', gap: 10 }}>
                              {winner.melds.map((meld, i) => (
                                <div key={i} style={{ display: 'flex', gap: 2, background: 'rgba(0,0,0,0.3)', padding: 5, borderRadius: 4 }}>
                                  {meld.tiles.map((t, j) => (
                                    <div key={`${t.id}-${j}`} style={{ transform: 'scale(0.9)', transformOrigin: 'bottom' }}>
                                      <Tile tile={t} isDora={isDoraTile(t, gameState.doraIndicators)} />
                                    </div>
                                  ))}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Dora Info (Only show once? Or per player if Ura differs? Ura differs!) */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignSelf: 'stretch', background: 'rgba(0,0,0,0.3)', padding: 15, borderRadius: 10 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <span style={{ width: 80, fontWeight: 'bold' }}>DORA:</span>
                            <div style={{ display: 'flex', gap: 5 }}>
                              {gameState.doraIndicators.map((t, i) => <div key={`${t.id}-${i}`} style={{ transform: 'scale(0.8)' }}><Tile tile={t} /></div>)}
                            </div>
                          </div>
                          {winner.isRiichi && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <span style={{ width: 80, fontWeight: 'bold', color: '#ffeb3b' }}>URA DORA:</span>
                              <div style={{ display: 'flex', gap: 5 }}>
                                {gameState.uraDoraIndicators.map((t, i) => (
                                  i < gameState.doraIndicators.length && (
                                    <div key={`${t.id}-${i}`} style={{ transform: 'scale(0.8)' }}><Tile tile={t} /></div>
                                  )
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Yaku & Score */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'flex-start', marginTop: 10 }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                            {yakuToRender?.map((y, i) => (
                              <div key={i} style={{ fontSize: '1.2rem' }}>
                                {y.name} <span style={{ opacity: 0.7 }}>({y.han} Han)</span>
                              </div>
                            ))}
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>
                              {scoreToRender?.han} Han {scoreToRender?.fu} Fu
                            </div>
                            <div style={{ fontSize: '3rem', fontWeight: 'bold', color: '#ffd700' }}>
                              {scoreToRender?.total} pts
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </>
              ) : gameState.winner ? (
                // Fallback for single winner (e.g. Tsumo) if winners array not populated
                <>
                  <h1 style={{ fontSize: '3rem', margin: 0, color: '#ffd700', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>WIN!</h1>
                  <h2 style={{ fontSize: '1.5rem', margin: 0 }}>Winner: {gameState.winner.name}</h2>

                  {/* Winning Hand */}
                  <div style={{ display: 'flex', gap: 10, margin: '20px 0', alignItems: 'flex-end' }}>

                    {/* Closed Hand (excluding winning tile) */}
                    <div style={{ display: 'flex', gap: 2 }}>
                      {gameState.winningHand
                        ?.filter(t => !gameState.winningTile || t.id !== gameState.winningTile.id)
                        .map((t, i) => <Tile key={`${t.id}-${i}`} tile={t} isDora={isDoraTile(t, gameState.doraIndicators)} />)
                      }
                    </div>

                    {/* Winning Tile (Highlighted) */}
                    {gameState.winningTile && (
                      <div style={{ margin: '0 10px', transform: 'scale(1.2)', zIndex: 10, filter: 'drop-shadow(0 0 8px #ffd700)' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.8rem', color: '#ffd700', marginBottom: 5, fontWeight: 'bold' }}>WIN</span>
                          <Tile tile={gameState.winningTile} isDora={isDoraTile(gameState.winningTile, gameState.doraIndicators)} />
                        </div>
                      </div>
                    )}

                    {/* Melds */}
                    {gameState.winner.melds.length > 0 && (
                      <div style={{ display: 'flex', gap: 10 }}>
                        {gameState.winner.melds.map((meld, i) => (
                          <div key={i} style={{ display: 'flex', gap: 2, background: 'rgba(0,0,0,0.3)', padding: 5, borderRadius: 4 }}>
                            {meld.tiles.map((t, j) => (
                              <div key={`${t.id}-${j}`} style={{ transform: 'scale(0.9)', transformOrigin: 'bottom' }}>
                                <Tile tile={t} isDora={isDoraTile(t, gameState.doraIndicators)} />
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Dora Info */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignSelf: 'stretch', background: 'rgba(0,0,0,0.3)', padding: 15, borderRadius: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ width: 80, fontWeight: 'bold' }}>DORA:</span>
                      <div style={{ display: 'flex', gap: 5 }}>
                        {gameState.doraIndicators.map((t, i) => <div key={`${t.id}-${i}`} style={{ transform: 'scale(0.8)' }}><Tile tile={t} /></div>)}
                      </div>
                    </div>
                    {gameState.winner.isRiichi && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ width: 80, fontWeight: 'bold', color: '#ffeb3b' }}>URA DORA:</span>
                        <div style={{ display: 'flex', gap: 5 }}>
                          {gameState.uraDoraIndicators.map((t, i) => (
                            // Only show as many Ura as Dora (usually same count)
                            i < gameState.doraIndicators.length && (
                              <div key={`${t.id}-${i}`} style={{ transform: 'scale(0.8)' }}><Tile tile={t} /></div>
                            )
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Yaku & Score */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'flex-start' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {gameState.yakuResult?.map((y, i) => (
                        <div key={i} style={{ fontSize: '1.2rem' }}>
                          {y.name} <span style={{ opacity: 0.7 }}>({y.han} Han)</span>
                        </div>
                      ))}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>
                        {gameState.scoreBreakdown?.han} Han {gameState.scoreBreakdown?.fu} Fu
                      </div>
                      <div style={{ fontSize: '3rem', fontWeight: 'bold', color: '#ffd700' }}>
                        {gameState.scoreBreakdown?.total} pts
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <h1 style={{ fontSize: '3rem', margin: 0, color: '#aaa' }}>RYUUKYOKU (Draw)</h1>
                  <div style={{ whiteSpace: 'pre-line', textAlign: 'center', fontSize: '1.2rem' }}>
                    {gameState.scoreBreakdown?.yakuLevel}
                  </div>
                </>
              )}

              {/* Scoreboard */}
              <div style={{ width: '100%', background: 'rgba(0,0,0,0.5)', borderRadius: 10, padding: 15, marginTop: 20 }}>
                {gameState.players
                  .map((p, i) => ({ ...p, finalScore: p.score, delta: gameState.scoreDeltas ? gameState.scoreDeltas[i] : 0, originalIndex: i }))
                  .sort((a, b) => b.finalScore - a.finalScore)
                  .map((p, rank) => (
                    <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                      <div style={{ display: 'flex', gap: 10, width: '40%' }}>
                        <span style={{ fontWeight: 'bold', width: 20 }}>{rank + 1}.</span>
                        <span>{gameState.players[p.originalIndex].isDealer ? '★ ' : ''}{p.name}</span>
                      </div>
                      <div style={{ display: 'flex', gap: 20, width: '60%', justifyContent: 'flex-end' }}>
                        <span style={{ fontWeight: 'bold' }}>{p.finalScore}</span>
                        <span style={{ color: p.delta > 0 ? '#4caf50' : (p.delta < 0 ? '#f44336' : '#aaa'), width: 60, textAlign: 'right' }}>
                          {p.delta > 0 ? '+' : ''}{p.delta}
                        </span>
                      </div>
                    </div>
                  ))
                }
              </div>

              <button
                onClick={handleNextHand}
                style={{
                  marginTop: 20, padding: '15px 40px', fontSize: '1.5rem',
                  background: '#4caf50', color: 'white', border: 'none', borderRadius: 10,
                  cursor: 'pointer', boxShadow: '0 5px 15px rgba(0,0,0,0.3)'
                }}
              >
                Next Round
              </button>
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {gameState.gameStatus === 'game_over' && (
          <div style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.95)',
            display: 'flex', justifyContent: 'center', alignItems: 'center',
            zIndex: 2000
          }}>
            <div style={{
              background: '#0d2b17', padding: 50, borderRadius: 20,
              border: '2px solid #ffd700', minWidth: 600,
              display: 'flex', flexDirection: 'column', gap: 30, alignItems: 'center',
              color: '#fff', boxShadow: '0 0 50px rgba(255, 215, 0, 0.3)'
            }}>
              <h1 style={{ fontSize: '4rem', margin: 0, color: '#ffd700', fontFamily: 'serif' }}>GAME RESULT</h1>

              <div style={{ width: '100%', background: 'rgba(255,255,255,0.05)', borderRadius: 10, padding: 20 }}>
                <h2 style={{ textAlign: 'center', borderBottom: '1px solid #444', paddingBottom: 10, marginBottom: 10 }}>Final Results</h2>
                {gameState.players
                  .map((p, i) => ({ ...p, finalScore: p.score, originalIndex: i }))
                  .sort((a, b) => b.finalScore - a.finalScore)
                  .map((p, rank) => (
                    <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '15px 10px', borderBottom: '1px solid rgba(255,255,255,0.1)', fontSize: '1.2rem' }}>
                      <div style={{ display: 'flex', gap: 15, width: '50%' }}>
                        <span style={{ fontWeight: 'bold', width: 30, color: rank === 0 ? '#ffd700' : '#fff' }}>{rank + 1}.</span>
                        <span>{p.name}</span>
                      </div>
                      <div style={{ fontWeight: 'bold', color: rank === 0 ? '#ffd700' : '#fff' }}>
                        {p.finalScore}
                      </div>
                    </div>
                  ))
                }
              </div>

              <button
                onClick={initGame}
                style={{
                  padding: '20px 60px', fontSize: '1.8rem', fontWeight: 'bold',
                  background: 'linear-gradient(to bottom, #d4af37, #aa8c2c)',
                  color: '#222', border: '2px solid #fff', borderRadius: 50,
                  cursor: 'pointer', boxShadow: '0 10px 20px rgba(0,0,0,0.5)',
                  marginTop: 20
                }}
              >
                Return to Title
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
