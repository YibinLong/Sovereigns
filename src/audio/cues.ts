import type { Accepted } from "../core/match";
import {
  ascensionMs,
  revealAt,
  impactFraction,
  timings,
  type Pace,
} from "../direction/timing";

export function dynamics(
  ply: number,
  captures: number,
  check: boolean,
  ended: boolean,
) {
  if (ended) return { valley: 0.15, siege: 0 };
  const tension = Math.min(1, captures * 0.115 + Math.max(0, ply - 14) * 0.012);
  const endgame = captures >= 22;
  return {
    valley: check ? 0.49 : endgame ? 0.63 : 0.83,
    siege: check ? 0.95 : endgame ? 0.09 : tension * 0.78,
  };
}

export type Sound =
  | "choose"
  | "march"
  | "hoof"
  | "clash"
  | "glass"
  | "gust"
  | "check"
  | "crown"
  | "victory"
  | "truce"
  | "dawnLoss"
  | "veilLoss"
  | "rumble";
export type Cue = { time: number; sound: Sound; gain: number };

export function loss(e: Accepted, mode: Pace) {
  const victim = e.capture?.piece;
  if (
    !victim ||
    (victim.type !== "q" && victim.type !== "r") ||
    e.result ||
    e.move.promotion ||
    (mode !== "Epic" && mode !== "Classic")
  )
    return;
  const epic = mode === "Epic";
  const queen = victim.type === "q";
  const impact = (timings[mode].capture * impactFraction(mode)) / 1000;
  return {
    impact,
    depth: queen ? 0.045 : 0.28,
    hold: (epic ? 1.18 : 0.56) * (queen ? 1 : 0.62),
    chant: queen
      ? ({
          sound: victim.color === "w" ? "dawnLoss" : "veilLoss",
          time: impact + (epic ? 0.38 : 0.19),
          gain: e.check ? 0.57 : 0.86,
        } satisfies Cue)
      : undefined,
  };
}
export function cues(e: Accepted, mode: Pace): Cue[] {
  const duration = timings[mode][e.capture ? "capture" : "move"] / 1000;
  const when = e.capture ? duration * impactFraction(mode) : duration * 0.81;
  const sequence: Cue[] = [];
  const add = (time: number, sound: Sound, gain = 1) =>
    sequence.push({ time, sound, gain });
  if (duration > 0.48) {
    if (e.role === "n") {
      for (let i = 0; i < 4; i++)
        add(when * (0.15 + i * 0.19), "hoof", 0.61 + i * 0.09);
    } else if (e.role === "r") add(0, "rumble", 0.8);
    else add(0.02, "march", 0.51);
    if (e.capture) add(Math.max(0.01, when - 0.32), "gust");
  }
  if (e.rookMove) add(when * 0.48, "march", 0.72);
  if (duration > 0.48 && e.rookMove) add(duration * 0.9, "rumble", 0.51);
  if (duration > 0.48 && e.capture && e.role === "r") add(when, "rumble", 0.8);
  add(when, e.capture ? "clash" : "march");
  if (duration > 0.48 && e.capture?.piece.type === "b")
    add(when, "glass", 0.78);
  const ascent = e.move.promotion ? ascensionMs[mode] / 1000 : 0;
  const end = duration + ascent;
  if (e.move.promotion) {
    if (ascent > 0.5) add(duration, "gust", 0.68);
    add(duration + ascent * revealAt, "crown");
  }
  if (e.result) {
    if (mode === "Epic" && "winner" in e.result) add(end, "rumble", 0.75);
    add(end + 0.12, "winner" in e.result ? "victory" : "truce");
  } else if (e.check) add((ascent ? end : when) + 0.09, "check");
  return sequence;
}
