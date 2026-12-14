import { test, expect } from "@playwright/test";

test("play and select on Map while the 3D renderer is still downloading", async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const scripts = new Set<string>();
  page.on("request", (req) => {
    if (req.resourceType() === "script")
      scripts.add(new URL(req.url()).pathname);
  });
  let engineRequested = false;
  await page.route("**/engine-*.js", async (route) => {
    engineRequested = true;
    await gate;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  try {
    await expect.poll(() => engineRequested).toBe(true);
    await expect(page.locator("#general")).toBeDisabled();
    await expect(page.locator("#arrival")).toBeVisible();
    await page.click("#early-map");
    await expect(page.locator("#arrival")).toBeHidden();
    await page.click('[data-square="e2"]');
    await page.click('[data-square="e4"]');
    await expect(page.locator("output")).toHaveText("Veil to move");
    await page.click("#flip");
    await page.click('[data-square="e7"]');
    await expect(page.locator('[data-square="e5"]')).toHaveAccessibleName(
      /legal move/,
    );
  } finally {
    release();
  }
  await expect(page.locator("#general")).toBeEnabled({ timeout: 15000 });
  await expect(page.locator("#diagram")).toBeVisible();
  await expect(page.locator('[data-square="e7"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.click("#general");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator("#diagram")).toBeHidden();
  // e5 in the flipped General camera at the test viewport.
  await page.mouse.click(542, 370);
  await expect(page.locator("output")).toHaveText("Dawn to move");
  await page.click("#journal");
  await expect(page.locator("#moves li span")).toHaveText(["1", "e4", "e5"]);
  // After a release the old shader URLs may no longer exist.
  expect(
    [...scripts].filter((s) =>
      /shader|shadowMap|\.fragment-|\.vertex-|\/wgsl-/i.test(s),
    ),
  ).toEqual([]);
});

test("invitation and both room seats work when the renderer never arrives", async ({
  browser,
}) => {
  const host = await browser.newPage(),
    guest = await browser.newPage();
  try {
    for (const page of [host, guest])
      await page.route("**/court-*.js", () => {});
    await host.goto("/");
    await host.click("#challenge");
    await expect(host.locator("#link")).toBeVisible({ timeout: 15000 });
    await guest.goto(await host.inputValue("#link"));
    await expect(guest.locator("#seat")).toContainText("Veil · Connected", {
      timeout: 15000,
    });
    for (const page of [host, guest]) {
      await page.click("#early-map");
      await expect(page.locator("#general")).toBeDisabled();
    }
    for (const s of ["e2", "e4"]) await host.click('[data-square="' + s + '"]');
    await expect(guest.locator("output")).toHaveText("Veil to move");
    for (const s of ["e7", "e5"])
      await guest.click('[data-square="' + s + '"]');
    await expect(host.locator("#diagram .destination")).toHaveAccessibleName(
      "e5, Veil pawn, destination",
    );
  } finally {
    await host.close();
    await guest.close();
  }
});

test("a failed entry download preserves the invitation for a manual retry", async ({
  browser,
  page,
}) => {
  const host = await browser.newPage();
  try {
    await host.goto("/");
    await host.click("#challenge");
    await host.waitForSelector("#link");
    await page.route("**/assets/index-*.js", (route) => route.abort(), {
      times: 1,
    });
    await page.goto(await host.inputValue("#link"));
    await expect(page.locator("output")).toHaveText("Game unavailable");
    expect(page.url().includes("#invite=")).toBe(true);
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page.locator("#seat")).toContainText("Veil · Connected", {
      timeout: 15000,
    });
    expect(page.url().includes("#invite=")).toBe(false);
    await expect(page.locator("#general")).toBeEnabled({ timeout: 15000 });
    await expect(page.locator("output")).toHaveText("Dawn to move");
  } finally {
    await host.close();
  }
});
