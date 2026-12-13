export const timings = {
  Epic: { move: 1250, capture: 3800 },
  Classic: { move: 590, capture: 1650 },
  Blitz: { move: 185, capture: 410 },
  Instant: { move: 0, capture: 0 },
};
export type Pace = keyof typeof timings;
// Keep the reveal and its musical downbeat on the same clock.
export const ascensionMs: Record<Pace, number> = {
  Epic: 3100,
  Classic: 850,
  Blitz: 170,
  Instant: 0,
};
export const revealAt = 0.46;
export function pace(value: string | null): Pace {
  return value && Object.hasOwn(timings, value) ? (value as Pace) : "Classic";
}
export const clamp = (v: number) => Math.max(0, Math.min(1, v));
export function ease(t: number) {
  const a = clamp(t);
  return a * a * (3 - 2 * a);
}
export const impactFraction = (mode: Pace) => (mode === "Blitz" ? 0.36 : 0.49);
export const contactGap = 0.79;
export function beat(t: number, mode: Pace, combat: boolean, distance: number) {
  if (!combat)
    return {
      advance: ease(t),
      windUp: 0,
      strike: 0,
      fall: 0,
      flare: 0,
      focus: 0,
    };
  const fast = mode === "Blitz";
  const impact = impactFraction(mode);
  const standOff = contactGap / Math.max(1, distance);
  const charge = fast ? ease(t / 0.42) : ease((t - 0.075) / 0.39);
  const advance =
    charge * (1 - standOff) +
    standOff * ease((t - (fast ? 0.4 : 0.62)) / (fast ? 0.57 : 0.32));
  const windUp = fast
    ? 0
    : ease((t - 0.15) / 0.22) * (1 - ease((t - 0.37) / 0.11));
  const strike =
    ease((t - impact + 0.11) / 0.11) * (1 - ease((t - impact - 0.045) / 0.27));
  const fall = ease((t - impact) / (fast ? 0.34 : 0.24));
  const flare = clamp((t - impact) / (fast ? 0.62 : 0.35));
  const focus =
    mode === "Epic" && combat
      ? ease(t / 0.31) * (1 - ease((t - 0.72) / 0.28))
      : 0;
  return { advance, windUp, strike, fall, flare, focus };
}
