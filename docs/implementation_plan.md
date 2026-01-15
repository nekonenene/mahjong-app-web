# Implementation Plan - Phase 2: Advanced Features

Implementing standard Japanese Mahjong mechanics including Calls (Naki), standard Yaku, and Game Modes.

## Proposed Changes

### 1. Game Modes & Menu
- [NEW] Component: `TitleScreen`
    - Selection for "East Only" (Tonpuusen) vs "South & East" (Hanchan)
    - Updates `GameState` to track round limit.

### 2. Naki System (Calls)
- [MODIFY] `GameState` in `types/mahjong.ts`:
    - Add `turnState`: `'drawing' | 'discarding' | 'interrupt_check'`
    - Add `pendingAction`: Store who can call on the current discard.
- [MODIFY] Logic in `engine.ts`/`App.tsx`:
    - **Interrupt Flow**:
        1. Player A discards.
        2. Game pauses. Check if Player B/C/D can Pon/Kan/Ron. Check if Player (Next) can Chi.
        3. If yes, show UI buttons.
        4. If action taken -> Transfer turn, execute action, then Discard phase.
        5. If ignored -> Resume normal flow.

### 3. Advanced Yaku Logic
- [NEW] `src/logic/yaku.ts`:
    - `calculateScore(hand, winningTile, isRon, wind, ...)`
    - Detects:
        - **Based**: Reach, Tanyao, Pinfu, Yakuhai (Dragons, Seat/Round Wind).
        - **Conditional**: Menzen Tsumo.
    - Returns `han` count and `fu` (simplified) for scoring.

### 4. Ron (Win on Discard)
- Enable players to win on an opponent's discard if they have a valid hand + Yaku.

## Verification Plan

### Automated Tests
- Unit test `checkYaku` with various hand configurations (e.g., Tanyao hand, Yakuhai hand).

### Manual Verification
- **Menu**: Verify starting creates the correct game length.
- **Naki**:
    - Discard a tile that an opponent has a pair of -> Verify "Pon" button appears.
    - Discard a tile that completes a sequence for next player -> Verify "Chi" button appears.
- **Ron**: Setup a "Tenpai" hand, discard winning tile from CPU -> Verify "Ron" works.
