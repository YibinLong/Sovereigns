import { expect, test } from "@playwright/test";

test("the reserve formations animate only in Throne and respect reduced motion", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/");
  await expect(page.locator("output")).toHaveText("Dawn to move", {
    timeout: 20000,
  });
  const flank = () =>
    page.screenshot({ clip: { x: 22, y: 272, width: 209, height: 174 } });
  const tactical = await flank();
  const loaded = page.waitForResponse("**/sovereigns.glb");
  await page.click("#throne");
  expect((await loaded).ok()).toBe(true);
  // Sample the left flank, clear of the Sovereign and the UI. Wait for the
  // streamed scene to finish compiling and then require continuing movement.
  const changes = async () => {
    const first = await flank();
    await page.waitForTimeout(240);
    return !first.equals(await flank());
  };
  await expect.poll(changes, { timeout: 10000 }).toBe(true);
  await expect.poll(changes).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(changes).toBe(false);
  const still = await flank();
  await page.click("#flip");
  await expect.poll(async () => still.equals(await flank())).toBe(false);
  await expect.poll(changes).toBe(false);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(changes).toBe(true);
  await page.click("#flip");
  await page.click("#general");
  await expect.poll(async () => tactical.equals(await flank())).toBe(true);
  expect(errors).toEqual([]);
});
