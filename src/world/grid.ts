import type { Square } from "chess.js";
export function coordinates(square: Square) {
  return { x: square.charCodeAt(0) - 97 - 3.5, z: 4.5 - Number(square[1]) };
}
export function squareAt(x: number, z: number): Square | undefined {
  if (!(x >= -4 && x < 4 && z > -4 && z <= 4)) return;
  return (String.fromCharCode(97 + Math.floor(x + 4)) +
    (Math.floor(4 - z) + 1)) as Square;
}
