import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

const url = process.argv[2] ?? "http://localhost:4173";
const output = ".tools/review";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" || m.text().includes("unavailable"))
      errors.push(m.text());
  });
  await page.goto(url);
  await page.waitForFunction(
    () => document.querySelector("output").value === "Dawn to move",
  );
  const capture = async (name) => {
    // Wait for two matching frames with ambient animation disabled.
    let previous = await page.screenshot();
    for (let attempt = 0; attempt < 20; attempt++) {
      await page.waitForTimeout(150);
      const next = await page.screenshot({
        path: output + "/" + name + ".png",
      });
      if (previous.equals(next)) return;
      previous = next;
    }
    throw Error(name + " did not settle");
  };
  const loaded = page.waitForResponse("**/sovereigns.glb");
  await page.click("#throne");
  const response = await loaded;
  assert(response.ok());
  await response.finished();
  await page.waitForFunction(
    () => document.querySelector("canvas")?.dataset.horizon === "ready",
  );
  console.log(
    await page.evaluate(() => {
      const asset = performance
        .getEntriesByType("resource")
        .find((e) => e.name.endsWith("/sovereigns.glb"));
      return {
        transferBytes: asset.transferSize,
        bodyBytes: asset.decodedBodySize,
        downloadMs: Math.round(asset.duration),
      };
    }),
  );
  for (const view of ["throne", "mortal", "general"]) {
    await page.click("#" + view);
    for (const seat of ["dawn", "veil"]) {
      const name = view + "-" + seat;
      await capture(name);
      const filter = await page.addStyleTag({
        content: "html{filter:grayscale(1)}",
      });
      await capture(name + "-gray");
      await filter.evaluate((el) => el.remove());
      await page.click("#flip");
    }
  }
  assert.deepEqual(errors, []);
  console.log("Saved both orientations in " + output);
} finally {
  await browser.close();
}
