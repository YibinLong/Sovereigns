// Run with Node 24 and a local preview or a deployed site. No room is created.
import { chromium } from "playwright";
import { strict as assert } from "node:assert";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto(
    process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
      "http://localhost:4173/",
  );
  await page.waitForFunction(
    () => document.querySelector("output").value === "Dawn to move",
  );
  console.log(
    await page.evaluate(() => {
      const gl = document.querySelector("canvas").getContext("webgl2");
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      const loads = performance
        .getEntriesByType("resource")
        .concat(performance.getEntriesByType("navigation"));
      return {
        renderer: info
          ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
          : "unknown",
        readyMs: Math.round(performance.now()),
        transferKiB: Math.round(
          loads.reduce((s, r) => s + r.transferSize, 0) / 1024,
        ),
      };
    }),
  );
  if (process.argv.includes("--throne")) {
    const ready = page.waitForResponse("**/sovereigns.glb");
    await page.click("#throne");
    assert((await ready).ok());
    await page.waitForSelector("canvas[data-horizon=ready]");
  }
  if (process.argv.includes("--steady")) {
    await page.click("#sound");
    await page.check("#fixed");
    await page.keyboard.press("Escape");
  }
  // Measure animation-frame cadence only during capture, excluding setup and pause.
  const idle = await page.evaluate(async (throne) => {
    const canvas = document.querySelector("canvas");
    const gl = canvas.getContext("webgl2");
    let draws = 0;
    for (const method of [
      "drawArrays",
      "drawElements",
      "drawArraysInstanced",
      "drawElementsInstanced",
    ]) {
      const draw = gl[method].bind(gl);
      gl[method] = (...args) => {
        draws++;
        return draw(...args);
      };
    }
    const idleDraws = [];
    if (throne) {
      for (let n = 0; n < 240 && idleDraws.length < 12; n++) {
        await new Promise(requestAnimationFrame);
        if (draws) idleDraws.push(draws);
        draws = 0;
      }
    }
    canvas.addEventListener("presenting", () => {
      const times = [];
      const sizes = new Set();
      const calls = [];
      draws = 0;
      let frame;
      function sample(t) {
        times.push(t);
        sizes.add(canvas.width + "x" + canvas.height);
        if (draws) calls.push(draws);
        draws = 0;
        frame = requestAnimationFrame(sample);
      }
      frame = requestAnimationFrame(sample);
      canvas.addEventListener(
        "settled",
        () => {
          cancelAnimationFrame(frame);
          const gaps = times
            .slice(1)
            .map((t, i) => t - times[i])
            .sort((a, b) => a - b);
          window.report = {
            frames: times.length,
            buffers: [...sizes],
            settled: canvas.width + "x" + canvas.height,
            medianDraws: calls.sort((a, b) => a - b)[
              Math.floor(calls.length / 2)
            ],
            medianMs: Number(gaps[Math.floor(0.5 * gaps.length)]?.toFixed(1)),
            fps: Math.round((1000 * gaps.length) / (times.at(-1) - times[0])),
            p95Ms: Number(gaps[Math.floor(0.95 * gaps.length)]?.toFixed(1)),
            over33ms: gaps.filter((g) => g > 33.5).length,
          };
        },
        { once: true },
      );
    });
    return idleDraws;
  }, process.argv.includes("--throne"));
  if (idle.length) console.log({ idleDraws: idle });
  const sequence = process.argv.includes("--infantry")
    ? ["e4", "a6", "e5", "d5", "exd6", "cxd6", "d4", "e5", "dxe5"]
    : ["Nf3", "e5", "Nxe5", "d6", "Nxf7"];
  for (const move of sequence) {
    const capture = move.includes("x");
    await page.selectOption("#pace", capture ? "Epic" : "Instant");
    await page.click("#journal");
    await page.fill("#notation", move);
    await page.press("#notation", "Enter");
    await page.locator("#ledger").waitFor({ state: "hidden" });
    if (capture) {
      await page.waitForFunction(() => window.report !== undefined);
      const report = await page.evaluate(() => {
        const r = window.report;
        delete window.report;
        return r;
      });
      console.log(move, report);
      assert(report.frames > 1);
      assert.equal(report.settled, "1920x1080");
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
