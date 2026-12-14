import { test, expect, type Page } from "@playwright/test";

async function enter(page: Page, notation: string) {
  await page.click("#journal");
  await page.fill("#notation", notation);
  await page.press("#notation", "Enter");
  await expect(page.locator("#ledger")).toBeHidden();
}
test("recover after refresh, cancel resignation and confirm it", async ({
  page,
}) => {
  await page.goto("/");
  const status = page.locator("output");
  await expect(status).toHaveText("Dawn to move");
  await page.selectOption("#pace", "Epic");
  await enter(page, "e4");
  await expect(page.locator("#skip")).toBeVisible();
  await page.reload();
  await expect(status).toHaveText("Veil to move");
  await expect(page.locator("#skip")).toBeHidden();
  await enter(page, "c7c5");
  await page.click("#journal");
  await expect(page.locator("#moves li span")).toHaveText(["1", "e4", "c5"]);
  await page.click("#resign");
  await page.keyboard.press("Escape");
  await expect(status).toHaveText("Dawn to move");
  await page.click("#resign");
  await page.click("#confirm");
  await expect(status).toHaveText("Veil wins");
  await page.reload();
  await expect(status).toHaveText("Veil wins");
  await page.click("#journal");
  await expect(page.locator("#commands")).toBeHidden();
  await expect(page.locator("#summary")).toContainText("resignation");
});
test("announce a drawing move and reload the seven-ply record", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("output")).toHaveText("Dawn to move");
  for (const notation of ["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1"])
    await enter(page, notation);
  await page.click("#journal");
  await page.fill("#notation", "Ng8");
  await page.click("#claim");
  await page.click("#confirm");
  await expect(page.locator("output")).toHaveText(
    "Draw · threefold repetition",
  );
  await page.reload();
  await expect(page.locator("output")).toHaveText(
    "Draw · threefold repetition",
  );
  await page.click("#journal");
  await expect(page.locator("#moves li:last-child span")).toHaveText([
    "4",
    "Ng1",
  ]);
});

test("keyboard promotion, invalid input and agreed draw persist", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("output")).toHaveText("Dawn to move");
  await page.selectOption("#pace", "Instant");
  for (const m of ["a4", "h5", "a5", "h4", "a6", "h3", "axb7", "hxg2"])
    await enter(page, m);
  await page.click("#journal");
  await page.fill("#notation", "b7a8");
  await page.press("#notation", "Enter");
  await expect(page.locator("#move-error")).toContainText("legal");
  await page.fill("#notation", "b7a8n");
  await page.press("#notation", "Enter");
  await page.click("#journal");
  await expect(page.locator("#moves li:last-child span")).toHaveText([
    "5",
    "bxa8=N",
  ]);
  await page.click("#agree");
  await page.click("#confirm");
  await expect(page.locator("output")).toHaveText("Draw · by agreement");
  await page.reload();
  await expect(page.locator("output")).toHaveText("Draw · by agreement");
});

test("resigning against a bare king previews a draw and restores both kings", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/");
  await expect(page.locator("output")).toHaveText("Dawn to move", {
    timeout: 15000,
  });
  await page.selectOption("#pace", "Instant");
  const line =
    "f4 Nh6 h4 a5 b3 d5 Rh2 Rg8 a4 d4 b4 e5 fxe5 Na6 bxa5 Ra7 h5 Nb8 Nc3 Qf6 exf6 Ng4 fxg7 Ba3 Bxa3 dxc3 dxc3 Rxa5 Rc1 f6 Bd6 Ne3 Bxc7 Re5 Bxe5 Nxf1 Bxb8 Kf7 Kxf1 Rf8 gxf8=R+ Kxf8 a5 f5 e3 Kf7 Qd5+ Kg7 Qxb7+ Kh8 Qxh7+ Kxh7 Rh3 Bb7 Bd6 Kh6 g4 Bd5 gxf5 Bg2+ Kxg2 Kg5";
  for (const move of line.split(" ")) await enter(page, move);
  await page.click("#journal");
  await page.click("#resign");
  await expect(page.locator("#decision-title")).toContainText(
    "Veil lacks mating material",
  );
  await page.click("#confirm");
  const result = "Draw · no mating material";
  await expect(page.locator("output")).toHaveText(result);
  await page.reload();
  await expect(page.locator("output")).toHaveText(result, { timeout: 15000 });
  await page.click("#map");
  await expect(page.locator('[data-unit="bk"]')).toHaveCount(1);
  await expect(page.locator('[data-unit="wk"]')).toHaveCount(1);
  await page.click("#journal");
  await expect(page.locator("#summary")).toContainText(result);
  await expect(page.locator("#moves li")).toHaveCount(31);
});
