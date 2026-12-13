import type { Sound } from "./cues";

// Each sound is built once. Damped modes make the metal transients ring at
// inharmonic ratios. An integrated exponential pitch drop gives the drum weight.
function makeSounds() {
  const rate = 32000;
  let seed = 73;
  const random = () =>
    ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * 2 -
    1;
  function render(name: Sound, seconds: number, write: () => void) {
    out = new Float32Array(Math.ceil(rate * seconds));
    write();
    // Early reflections in the stone court.
    for (const [delay, g] of [
      [0.061, 0.15],
      [0.121, 0.1],
      [0.177, 0.08],
    ]) {
      const offset = Math.round(delay * rate);
      for (let i = out.length - 1; i >= offset; i--)
        out[i] += out[i - offset] * g;
    }
    for (let i = 0; i < out.length; i++)
      out[i] =
        0.75 *
        Math.tanh(out[i]) *
        Math.min(1, (out.length - i) / (0.09 * rate));
    self.postMessage({ name, rate, samples: out }, { transfer: [out.buffer] });
  }
  let out: Float32Array;
  function layer(
    start: number,
    attack: number,
    decay: number,
    wave: (t: number) => number,
  ) {
    const offset = Math.floor(start * rate);
    for (let i = offset; i < out.length; i++) {
      const t = (i - offset) / rate;
      out[i] += Math.min(1, t / attack) * Math.exp(-t / decay) * wave(t);
    }
  }
  function mode(
    f: number,
    g: number,
    d: number,
    start = 0,
    drop = 0,
    a = 0.002,
  ) {
    layer(
      start,
      a,
      d,
      (t) =>
        g *
        Math.sin(Math.PI * 2 * (t * f - drop * 0.031 * Math.exp(-t / 0.031))),
    );
  }
  function noise(f: number, g: number, d: number, start = 0, a = 0.002) {
    let slow = 0,
      fast = 0;
    const low = 1 - Math.exp(-f / rate),
      high = 1 - Math.exp((-8 * f) / rate);
    layer(start, a, d, () => {
      const x = random();
      slow += low * (x - slow);
      fast += high * (x - fast);
      return g * (fast - slow);
    });
  }
  function bell(f: number, g: number, t: number) {
    for (const [r, level, life] of [
      [0.5, 0.27, 1.6],
      [1, 1, 1.1],
      [1.003, 0.58, 1.3],
      [1.2, 0.28, 0.52],
      [2, 0.32, 0.6],
      [2.71, 0.18, 0.33],
      [4.05, 0.1, 0.3],
    ])
      mode(f * r, g * level, life, t, 0, 0.01);
  }
  render("choose", 0.34, () => {
    mode(504, 0.34, 0.034, 0, 120);
    mode(1410, 0.13, 0.058);
    noise(3200, 0.2, 0.015);
  });
  render("march", 0.49, () => {
    mode(112, 0.65, 0.061, 0, 175);
    noise(1200, 0.41, 0.052);
    mode(419, 0.155, 0.084, 0.012);
    mode(1063, 0.077, 0.11, 0.016);
  });
  render("hoof", 0.39, () => {
    for (const t of [0, 0.059]) {
      mode(124, 0.49, 0.04, t, 112);
      mode(344, 0.23, 0.029, t);
      noise(730, 0.47, 0.04, t);
    }
  });
  render("gust", 0.49, () => {
    noise(910, 0.73, 0.21, 0, 0.22);
    mode(94, 0.23, 0.25, 0, 110, 0.2);
  });
  render("clash", 1.88, () => {
    mode(53, 1.1, 0.32, 0, 235);
    mode(128, 0.44, 0.14, 0.006, 64);
    noise(350, 0.99, 0.24);
    noise(4400, 0.84, 0.066);
    for (const [freq, gain] of [
      [732, 0.23],
      [1051, 0.24],
      [1669, 0.19],
      [2436, 0.11],
      [3701, 0.092],
    ])
      mode(freq, gain, 0.21 + 167 / freq, 0.014);
    for (let i = 0; i < 10; i++) noise(2800, 0.23, 0.034, 0.12 + i * 0.04);
  });
  render("glass", 1.36, () => {
    mode(1174.66, 0.23, 0.32);
    mode(1760, 0.17, 0.4, 0.012);
    for (let i = 0; i < 19; i++) {
      const at = 0.035 + 0.68 * (i / 19) ** 1.7;
      const hz = 2349.32 * (1 + 0.53 * Math.sin(i * 4.37));
      mode(hz, 0.12 * (1 - i / 22), 0.086, at);
      mode(hz * 1.67, 0.064 * (1 - i / 22), 0.061, at + 0.003);
    }
  });
  render("rumble", 1.94, () => {
    noise(138, 1, 0.61, 0, 0.18);
    mode(47, 0.46, 0.65, 0, 10, 0.28);
  });
  render("check", 2.53, () => {
    bell(146.83, 0.41, 0);
    mode(69.3, 0.31, 0.63, 0, 0, 0.17);
  });
  render("crown", 2.7, () =>
    [293.66, 440, 587.33, 698.46].forEach((f, i) => bell(f, 0.21, i * 0.127)),
  );
  render("victory", 5.8, () => {
    bell(146.83, 0.44, 0);
    bell(220, 0.33, 0.35);
    bell(293.66, 0.26, 0.74);
    for (const f of [73.42, 110, 146.83, 185, 220, 293.66])
      mode(f, 0.179, 1.84, 0.42, 0, 0.55);
  });
  render("truce", 4.38, () => {
    bell(220, 0.31, 0);
    bell(146.83, 0.29, 0.5);
  });
}
makeSounds();
self.close();
