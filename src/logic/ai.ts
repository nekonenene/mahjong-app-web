import type { Tile } from '../types/mahjong';

export const getDiscardTile = (hand: Tile[]): Tile => {
  // Simple AI: Discard the first isolated tile, or random if all look useful (placeholder)
  // For now, just discard the last drawn tile (Right-most) or random to keep it dynamic.
  // A slightly better heuristic: discard Winds/Dragons if not a pair, otherwise random suit tile.

  // 1. Try to discard isolated Winds/Dragons
  const isolatedHonor = hand.find(t =>
    (t.suit === 'wind' || t.suit === 'dragon') &&
    hand.filter(h => h.suit === t.suit && h.value === t.value).length === 1
  );
  if (isolatedHonor) return isolatedHonor;

  // 2. Otherwise, discard a random tile (simulating "thinking" or bad play for now)
  const randomIndex = Math.floor(Math.random() * hand.length);
  return hand[randomIndex];
};
