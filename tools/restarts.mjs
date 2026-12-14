import { chromium } from "playwright";
import { strict as assert } from "node:assert";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    // Count explicit allocations and disposals without retaining GL objects.
    window.balance = {};
    const proto = WebGL2RenderingContext.prototype;
    for (const kind of [
      "Buffer",
      "Texture",
      "Program",
      "VertexArray",
      "Framebuffer",
      "Renderbuffer",
    ]) {
      const objects = new WeakSet();
      window.balance[kind] = 0;
      for (const op of ["create", "delete"]) {
        const original = proto[op + kind];
        proto[op + kind] = function (...args) {
          const result = original.apply(this, args);
          if (op === "create" && result) {
            objects.add(result);
            window.balance[kind]++;
          }
          if (op === "delete" && objects.delete(args[0]))
            window.balance[kind]--;
          return result;
        };
      }
    }
  });
  const cdp = await page.context().newCDPSession(page);
  await page.goto(
    process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
      "http://127.0.0.1:4173/",
  );
  await page.click("#throne");
  await page.waitForSelector("canvas[data-horizon=ready]");
  console.log(
    browser.version(),
    await page.evaluate(() => {
      const gl = document.querySelector("canvas").getContext("webgl2");
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      return info
        ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER);
    }),
  );
  await page.selectOption("#pace", "Instant");
  const rows = [];
  for (let round = 1; round <= 32; round++) {
    for (const move of ["e4", "d5", "exd5", "Qxd5"]) {
      await page.click("#journal");
      // Editing the input adds browser undo history. Isolate the game by default.
      if (process.argv.includes("--edit")) await page.fill("#notation", move);
      else
        await page.locator("#notation").evaluate((input, san) => {
          input.value = san;
        }, move);
      await page.press("#notation", "Enter");
      await page.locator("#ledger").waitFor({ state: "hidden" });
    }
    await page.click("#new");
    await page.click("#reset [value=new]");
    await page.waitForFunction(
      () => document.querySelector("output").value === "Dawn to move",
    );
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    await cdp.send("HeapProfiler.collectGarbage");
    const { usedSize, backingStorageSize } = await cdp.send(
      "Runtime.getHeapUsage",
    );
    const { nodes, jsEventListeners } = await cdp.send("Memory.getDOMCounters");
    rows.push({
      round,
      heapKiB: Math.round(usedSize / 1024),
      backingKiB: Math.round(backingStorageSize / 1024),
      nodes,
      jsEventListeners,
      ...(await page.evaluate(() => window.balance)),
    });
  }
  console.table(rows.filter(({ round }) => round === 1 || round % 4 === 0));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
