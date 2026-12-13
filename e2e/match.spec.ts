import { settledBoard } from "./settled";
import { writeFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";

test("play through mate on the rendered board, restart and reverse", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  const turn = page.locator("output");
  await expect(turn).toHaveText("Dawn to move", { timeout: 20000 });
  const play = async (
    x: number,
    y: number,
    a: number,
    b: number,
    label: string,
  ) => {
    await page.mouse.click(x, y);
    await page.mouse.click(a, b);
    await expect(turn).toHaveText(label);
  };
  // Screen coordinates measured on the general camera, independent of grid code.
  await play(685, 490, 679, 428, "Veil to move");
  await play(607, 221, 609, 315, "Dawn to move");
  await play(760, 490, 744, 370, "Veil to move");
  await play(546, 178, 811, 370, "Veil wins");
  await page.click("#new");
  await page.locator("#reset button[value=new]").click();
  await expect(turn).toHaveText("Dawn to move");
  await page.click("#flip");
  await page.waitForFunction(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))),
      ),
  );
  await play(546, 221, 543, 315, "Veil to move");
  await page.click("#throne");
  await expect(page.locator("#throne")).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("the optional horizon streams on demand and a failed request allows retry", async ({
  page,
}) => {
  let attempts = 0;
  await page.route("**/sovereigns.glb", (route) =>
    ++attempts === 1
      ? route.fulfill({ status: 404, body: "missing" })
      : route.continue(),
  );
  await page.goto("/");
  await expect(page.locator("output")).toHaveText("Dawn to move");
  expect(attempts).toBe(0);
  const warning = page.waitForEvent("console", (m) =>
    m.text().includes("Distant scenery unavailable"),
  );
  await page.click("#throne");
  await warning;
  await page.click("#general");
  await page.mouse.click(685, 490);
  await page.mouse.click(679, 428);
  await expect(page.locator("output")).toHaveText("Veil to move");
  const recovered = page.waitForResponse("**/sovereigns.glb");
  await page.click("#throne");
  expect((await recovered).ok()).toBe(true);
});

test("capture converges after a skip, speed change or full playback", async ({
  page,
}) => {
  await page.goto("/");
  const tempo = page.locator("#pace");
  const skip = page.locator("#skip");
  const turn = page.locator("output");
  await expect(turn).toHaveText("Dawn to move");
  let expected: Buffer | undefined;
  // The four empty ranks include both the capture and its departure square.
  const pavement = { x: 360, y: 245, width: 430, height: 207 };
  const clean = await settledBoard(page, pavement);
  for (const mode of [
    "Instant",
    "Epic",
    "Classic",
    "Blitz",
    "full",
    "reduced",
  ]) {
    await expect(turn).toHaveText("Dawn to move");
    await tempo.selectOption("Instant");
    for (const [x, y] of [
      [612, 490],
      [610, 370],
      [545, 220],
      [543, 317],
    ])
      await page.mouse.click(x, y);
    if (mode === "reduced")
      await page.emulateMedia({ reducedMotion: "reduce" });
    await tempo.selectOption(
      mode === "full" || mode === "reduced" ? "Epic" : mode,
    );
    await page.mouse.click(610, 370);
    await page.mouse.click(543, 317);
    await expect(turn).toHaveText("Veil to move");
    if (mode === "Epic") {
      await expect(skip).toBeVisible();
      await page.keyboard.press("Escape");
    }
    if (mode === "Classic") {
      await expect(skip).toBeVisible();
      await tempo.selectOption("Blitz");
    }
    if (mode === "reduced" || mode === "Instant")
      expect(await skip.isVisible()).toBe(false);
    await expect(skip).toBeHidden({ timeout: 9000 });
    const board = await settledBoard(page, {
      x: 235,
      y: 113,
      width: 680,
      height: 511,
    });
    expected ??= board;
    if (!board.equals(expected)) {
      await writeFile(test.info().outputPath("Instant.png"), expected);
      await writeFile(test.info().outputPath(mode + ".png"), board);
    }
    expect(board.equals(expected), "rendered board for " + mode).toBe(true);
    await page.click("#new");
    await page.locator("#reset button[value=new]").click();
  }
  await expect(turn).toHaveText("Dawn to move");
  const reset = await settledBoard(page, pavement);
  if (!reset.equals(clean)) {
    await writeFile(test.info().outputPath("clean.png"), clean);
    await writeFile(test.info().outputPath("reset.png"), reset);
  }
  expect(reset.equals(clean), "reset stone").toBe(true);
});
