import type { Accepted } from "../core/match";
import { coordinates } from "../world/grid";
import type { RoyalState } from "./royal";
import { clamp, impactFraction, type Pace } from "./timing";

export type Signal = [
  progress: number,
  victor: number,
  file: number,
  hold: boolean,
];
export const restSignal: Signal = [0, 0, 0, false];

export function captureSignal(move: Accepted, mode: Pace, t: number): Signal {
  if (!move.capture || mode === "Instant" || mode === "Blitz")
    return restSignal;
  const impact = impactFraction(mode);
  return [
    clamp((t - impact) / (1 - impact)),
    move.capture.piece.color === "w" ? -1 : 1,
    coordinates(move.capture.square).x,
    false,
  ];
}

export function verdictSignal(
  royal: RoyalState | undefined,
  t: number,
): Signal {
  if (royal?.kind === "draw") return [clamp(t), 0, 0, true];
  if (royal?.kind === "surrender")
    return [
      clamp(t),
      royal.loser === "w" ? -1 : 1,
      coordinates(royal.king).x,
      true,
    ];
  return restSignal;
}
