# Mahjong App: Future Roadmap & Gap Analysis

Based on the current implementation, here is a breakdown of features required to make this a fully-fledged, competitive Riichi Mahjong game.

## 1. Rule Completeness (Critical for "Real" Mahjong)

The current version implements the "skeleton" of Mahjong. To support proper play, the following are needed:

### 🀄 Missing Yaku (Hand Patterns)
Currently, only basic Yaku (Tanyao, Yakuhai, Honitsu, Chinitsu) are supported.
- **Structural Yaku**:
    - **Pinfu (平和)**: Requires strict "Fu" checking (no point-generating sets/pair) and multi-sided wait structure analysis.
    - **Iipeiko (一盃口)**: Two identical sequences.
    - **Chiitoitsu (Seven Pairs)**: Special hand structure (not 4 sets + 1 pair).
    - **Kokushi Musou (Thirteen Orphans)**: Special Yakuman structure.
- **Sequence Yaku**:
    - **Sanshoku Doujun (Three Color Straight)**.
    - **Itsu (Straight)**.
- **Terminal Yaku**:
    - **Chanta / Junchan**.
    - **Honroutou**.

### 🧮 Advanced Scoring & Evaluation
- **Precise Fu Calculation**: Currently uses an estimate. Needs to detect:
    - Wait types: Penchan (Edge), Kanchan (Middle), Tanki (Pair).
    - Win method impacts: Tsumo vs Ron on different tile groups.
- **Hand Decomposition Engine**: Needs to find the *optimal* way to split a hand (e.g., does 233445 constitute two sequences 234+345 or two pairs? The choice affects Pinfu/Ryanpeiko).
- **Ura-Dora (裏ドラ)**: Revealing hidden Dora indicators when a player wins with Riichi.
- **Kan-Dora**: Revealing new indicators when a Kan occurs.

### 🔄 Game Flow Mechanics
- **Ryuukyoku (Draw Games)**:
    - When walls are exhausted.
    - **Tenpai Check**: Players reveal hands; those not in Tenpai pay those who are (Noten Bappu).
- **Dealer Mechanics**:
    - **Renchan (Dealer Repeats)**: If dealer wins or is Tenpai at draw.
    - **Honba (Counter Sticks)**: 100/300 point bonuses for repeated dealer rounds.
- **Chombo (Foul Check)**: Penalty logic for invalid wins (e.g., Ron while in Furiten).

## 2. Player Actions

- **Ankan (Closed Kan)**: Declaring a Kan with 4 tiles in hand (doesn't open the hand).
- **Kakan (Added Kan)**: Adding a 4th tile to an already open Pon.
- **Chankan**: Winning on someone else's Added Kan.

## 3. Operations & AI

- **Smarter AI**:
    - Current AI is random discard.
    - Needs: **Shanten calculation** (efficiency) and **Defense** (folding against Riichi).
- **Auto-Buttons**: "Auto-Win", "No-Call" toggle to improve pacing.

## 4. UI/UX Polish

- **Wait Indicator**: Show which tiles the player is waiting for (and how many are left in the wall).
- **Detailed Result Screen**: Breakdown of "30 Fu 4 Han" showing exactly where the Fu came from.
- **Animations**:
    - Hand sorting animation.
    - Dynamic cameras or effects for declaring "Ron"/"Tsumo".

## Implementation Priority Recommendation

1.  **Ryuukyoku & Tenpai Payments**: Essential for games that don't end in a win.
2.  **Seven Pairs (Chiitoitsu)**: Very common hand type that breaks the current "4 sets" logic.
3.  **Basic Pinfu Logic**: The most common Yaku, essential for realistic scoring.
4.  **Ura-Dora**: Adds the crucial "luck" element to Riichi.
