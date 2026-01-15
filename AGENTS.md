# AGENTS.md

This document outlines the architecture and implementation of the "Agents" (Players) in the Mahjong application.

## Overview
The application supports 4 players per game. Currently, the setup is:
- **Player 0**: Human (User)
- **Player 1**: CPU 1
- **Player 2**: CPU 2
- **Player 3**: CPU 3

## Agent Data Structure
All agents (Human and CPU) are represented by the `Player` interface defined in `src/types/mahjong.ts`.

```typescript
export interface Player {
  id: string;               // e.g. 'player1'
  name: string;             // Display name
  hand: Tile[];             // Current tiles in hand (13 or 14)
  discards: Tile[];         // List of discarded tiles
  melds: Meld[];            // Open sets (Pon, Chi, Kan)
  isDealer: boolean;
  score: number;
  isRiichi: boolean;
  isDoubleRiichi: boolean;
  riichiDiscardIndex: number | null;
}
```

## Agent Implementations

### 1. Human Agent (Player 0)
- **Controller**: Driven by User Input via the React UI (`App.tsx`).
- **Capabilities**:
  - **Discard**: Click on a tile in the hand to discard.
  - **Action**: Buttons appear for Pon/Chi/Kan/Ron when applicable (Interrupt State).
  - **Riichi**: Manual Riichi button appears when conditions are met.

### 2. CPU Agents (Players 1-3)
- **Controller**: Logic residing in `src/logic/ai.ts` and managed by the `handleCpuTurn` effect in `App.tsx`.
- **Behavior**:
  - **Turn Delay**: A 700ms delay simulates "thinking" time.
  - **Discard Logic**:
    - Currently implements a simple heuristic:
      1. Discard isolated Winds/Dragons first.
      2. If no isolated honors, discard a random tile.
    - *Planned*: Shanten-based efficiency logic.
  - **Melds (Naki)**:
    - Currently **Disabled**. CPUs do not call Pon/Chi/Kan.
    - *Planned*: Evaluation logic to call on Yakuhai or Doraless Pon.
  - **Riichi**:
    - Not explicitly implemented for CPUs in the current loop (they just discard).
  - **Ron**:
    - Checks for Ron on Human discard (Simple consistency check).

## Future AI Roadmap
To improve the single-player experience, the CPU Agents need the following upgrades (as detailed in `ROADMAP.md`):

1.  **Shanten Calculation**: Implement algorithm to calculate the minimum tiles to Tenpai to guide discards efficiency.
2.  **Defensive Play**: AI should avoid discarding dangerous tiles when Human is in Riichi.
3.  **Personality Profiles**:
    - *Aggressive*: Prioritizes speed/melds.
    - *Defensive*: Prioritizes safe tiles.
    - *Riichi-Lover*: Aims for Menzen Riichi.

## Interaction Flow
1.  **Turn Start**: Game state updates to `currentPlayerIndex`.
2.  **Human Turn**: UI unlocks.
3.  **CPU Turn**: `useEffect` detects CPU index → waits → calls `handleCpuTurn`.
4.  **Discard**: Tile moved to discards.
5.  **Interrupt Check**: System checks if *other* players can call (currently only checks Human ability to call).
6.  **Next Turn**: If no call, turn advances to `(index + 1) % 4`.
