// Measure click dispatch and rendering separately from display scanout.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype;
    const locate = proto.getUniformLocation;
    const use = proto.useProgram;
    const orders = new WeakSet();
    let drawing = false;
    proto.getUniformLocation = function (program, name) {
      if (name === "orderKind") orders.add(program);
      return locate.call(this, program, name);
    };
    proto.useProgram = function (program) {
      drawing = orders.has(program);
      return use.call(this, program);
    };
    window.drawingOrders = () => drawing;
  });
  await page.goto(process.argv[2] ?? "http://127.0.0.1:4173");
  await page.waitForSelector("#general:enabled");
  await page.evaluate(() => {
    const canvas = document.querySelector("canvas");
    const gl = canvas.getContext("webgl2");
    const draw = gl.drawElements;
    let sample;
    window.samples = [];
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntriesByName("click")) {
        if (entry.target !== canvas) continue;
        const click = window.samples.find((s) => s.start === entry.startTime);
        if (click) click.paint = entry.duration;
      }
    });
    observer.observe({ type: "event", durationThreshold: 16 });
    canvas.addEventListener(
      "click",
      (e) => {
        sample = { start: e.timeStamp, queue: performance.now() - e.timeStamp };
      },
      true,
    );
    canvas.addEventListener("click", () => {
      sample.handler = performance.now() - sample.start;
    });
    gl.drawElements = function (...args) {
      draw.apply(this, args);
      if (!sample || !window.drawingOrders()) return;
      const current = sample;
      sample = undefined;
      current.submit = performance.now() - current.start;
      window.samples.push(current);
    };
  });
  for (const [mode, x, y] of [
    ["general", 54, 735],
    ["throne", 64, 775],
  ]) {
    if (mode === "throne") {
      await page.click("#throne");
      await page.waitForSelector("canvas[data-horizon=ready]");
    }
    await page.waitForTimeout(500);
    await page.evaluate(() => (window.samples = []));
    for (let i = 0; i < 41; i++) {
      await page.mouse.click(
        960 + (i % 2 ? -x : x) * (mode === "throne" ? -1 : 1),
        y,
      );
      await page.waitForFunction((n) => window.samples.length === n, i + 1, {
        timeout: 3000,
      });
      await page.waitForTimeout(50);
    }
    await page.waitForTimeout(250);
    const [first, ...rest] = await page.evaluate(() => window.samples);
    console.log(mode, "first", first);
    for (const key of ["handler", "submit", "paint"]) {
      const values = rest
        .map((s) => s[key])
        .filter(Number.isFinite)
        .sort((a, b) => a - b);
      if (!values.length) continue;
      console.log(
        key,
        values.length,
        "p50",
        values[Math.ceil(values.length * 0.5) - 1].toFixed(1),
        "p95",
        values[Math.ceil(values.length * 0.95) - 1].toFixed(1),
        "max",
        values.at(-1).toFixed(1),
      );
    }
    assert.equal(await page.locator("output").textContent(), "Dawn to move");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
