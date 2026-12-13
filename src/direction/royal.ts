import type { Color, Square } from "chess.js";
import type { Match } from "../core/match";
import type { Actor } from "./direct";
import { coordinates } from "../world/grid";
import { ease, type Pace } from "./timing";

export type RoyalState =
  | { kind: "check"; king: Square; threats: Square[] }
  | { kind: "surrender"; king: Square; loser: Color }
  | { kind: "draw"; dawn: Square; veil: Square };

export function royalState(match: Match): RoyalState | undefined {
  const result = match.result;
  if (result) {
    if (!("winner" in result))
      return { kind: "draw", dawn: match.king("w"), veil: match.king("b") };
    const loser = result.winner === "w" ? "b" : "w";
    return { kind: "surrender", king: match.king(loser), loser };
  }
  if (match.check)
    return {
      kind: "check",
      king: match.king(match.turn),
      threats: match.checkingSquares,
    };
}

export function responseDuration(state: RoyalState | undefined, mode: Pace) {
  if (!state) return 0;
  if (state.kind === "check")
    return { Epic: 620, Classic: 270, Blitz: 0, Instant: 0 }[mode];
  return {
    Epic: state.kind === "draw" ? 2200 : 4400,
    Classic: 1150,
    Blitz: 230,
    Instant: 0,
  }[mode];
}

// Rotate from rest each frame so a skipped shot and a replayed position agree.
export function royalPose(
  state: RoyalState,
  actors: Map<Square, Actor>,
  progress: number,
) {
  function face(square: Square, toward: Square, amount: number) {
    const king = actors.get(square)!;
    const a = coordinates(square),
      b = coordinates(toward);
    const angle = Math.atan2(a.x - b.x, a.z - b.z) - king.yaw;
    king.root.rotation.y =
      king.yaw + amount * Math.atan2(Math.sin(angle), Math.cos(angle));
  }
  if (state.kind === "check") {
    face(state.king, state.threats[0], ease(progress));
    return;
  }
  if (state.kind === "draw") {
    const turn = ease(progress / 0.46);
    face(state.dawn, state.veil, turn);
    face(state.veil, state.dawn, turn);
    const nod =
      ease((progress - 0.3) / 0.32) * (1 - ease((progress - 0.72) / 0.28));
    for (const square of [state.dawn, state.veil]) {
      const king = actors.get(square)!;
      if (king.torso) king.torso.rotation.x = -0.38 * nod;
      if (king.arm) king.arm.rotation.x = -0.54 * nod;
    }
    return;
  }
  const king = actors.get(state.king)!;
  const bow = ease((progress - 0.18) / 0.53);
  king.root.rotation.y = king.yaw;
  if (king.torso) king.torso.rotation.x = -0.79 * bow;
  if (king.arm) king.arm.rotation.x = -0.77 * ease((progress - 0.12) / 0.48);
}
