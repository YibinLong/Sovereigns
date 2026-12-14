import { test, expect, type Browser, type Page } from "@playwright/test";
import { settledBoard } from "./settled";

async function players(browser: Browser) {
  const host = await browser.newPage();
  const guest = await browser.newPage();
  await host.goto("/");
  await expect(host.locator("output")).toHaveText("Dawn to move", {
    timeout: 15000,
  });
  await host.click("#challenge");
  await expect(host.locator("#link")).toBeVisible({ timeout: 15000 });
  const link = await host.inputValue("#link");
  await guest.goto(link);
  await expect(guest.locator("#seat")).toContainText("Veil · Connected", {
    timeout: 15000,
  });
  await expect(host.locator("#seat")).toContainText("Dawn · Connected");
  expect(guest.url()).not.toContain("#invite");
  await host.selectOption("#pace", "Epic");
  await guest.selectOption("#pace", "Instant");
  return { host, guest, link };
}
async function order(page: Page, text: string) {
  await page.click("#journal");
  await page.fill("#notation", text);
  await page.press("#notation", "Enter");
  await expect(page.locator("#ledger")).toBeHidden();
}

test("one-use link, two perspectives, reload and checkmate", async ({
  browser,
}) => {
  const { host, guest, link } = await players(browser);
  await host.click("#sound");
  await expect(host.locator("#alternate")).toBeHidden();
  await host.check("#fixed");
  await host.keyboard.press("Escape");
  await guest.click("#sound");
  await expect(guest.locator("#fixed")).not.toBeChecked();
  await guest.keyboard.press("Escape");
  const stranger = await browser.newPage();
  await stranger.goto(link);
  await expect(stranger.locator("#notice")).toContainText("already used", {
    timeout: 15000,
  });
  await stranger.close();
  await guest.click("#journal");
  await expect(guest.locator("#entry")).toBeHidden();
  await guest.keyboard.press("Escape");
  await guest.click("#mortal");
  await expect(guest.locator("#guide")).toBeVisible();
  await order(host, "f3");
  await expect(guest.locator("output")).toHaveText("Veil to move");
  await expect(guest.locator("#general")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(guest.locator("#guide")).toBeHidden();
  await guest.reload();
  await expect(guest.locator("output")).toHaveText("Veil to move", {
    timeout: 15000,
  });
  await order(guest, "e5");
  await expect(host.locator("output")).toHaveText("Dawn to move");
  await order(host, "g4");
  await expect(guest.locator("output")).toHaveText("Veil to move");
  await guest.click("#map");
  await guest.click('[data-square="d8"]');
  await guest.click('[data-square="h4"]');
  await expect(guest.locator("#diagram .destination")).toHaveAccessibleName(
    "h4, Veil queen, destination",
  );
  for (const page of [host, guest]) {
    await expect(page.locator("output")).toHaveText("Veil wins");
    await page.click("#journal");
    await expect(page.locator("#moves li:last-child span")).toHaveText([
      "2",
      "g4",
      "Qh4#",
    ]);
  }
  await host.reload();
  await expect(host.locator("output")).toHaveText("Veil wins", {
    timeout: 15000,
  });
  await host.click("#new");
  await expect(host.locator("output")).toHaveText("Dawn to move", {
    timeout: 15000,
  });
  await host.close();
  await guest.close();
});

test("draw requires separate seats", async ({ browser }) => {
  const { host, guest } = await players(browser);
  await host.click("#journal");
  await host.click("#agree");
  await host.click("#confirm");
  await expect(guest.locator("#notice")).toContainText("Draw offered");
  await host.click("#journal");
  await expect(host.locator("#agree")).toBeDisabled();
  await guest.click("#journal");
  await guest.click("#agree");
  await guest.click("#confirm");
  for (const page of [host, guest]) {
    await expect(page.locator("output")).toHaveText("Draw · by agreement");
    await page.close();
  }
});

test("only one browser can redeem a racing invitation", async ({
  browser,
  baseURL,
}) => {
  const host = await browser.newPage();
  await host.goto("/");
  await expect(host.locator("output")).toHaveText("Dawn to move", {
    timeout: 15000,
  });
  await host.click("#challenge");
  await expect(host.locator("#link")).toBeVisible({ timeout: 15000 });
  const url = new URL(await host.inputValue("#link"));
  const id = url.searchParams.get("room");
  const token = new URLSearchParams(url.hash.slice(1)).get("invite")!;
  const seats = await Promise.all([browser.newContext(), browser.newContext()]);
  const results = await Promise.all(
    seats.map((c) =>
      c.request.post("/api/rooms/" + id + "/join", {
        headers: { Origin: baseURL!, "X-Invite": token },
      }),
    ),
  );
  expect(results.map((r) => r.status()).sort()).toEqual([204, 409]);
  await Promise.all(seats.map((c) => c.close()));
  await host.close();
});

test("both seats reconstruct a marked battlefield after reconnecting", async ({
  browser,
}) => {
  const { host, guest } = await players(browser);
  try {
    await host.selectOption("#pace", "Instant");
    for (const [i, san] of [
      "e4",
      "d5",
      "exd5",
      "Qxd5",
      "Nc3",
      "Qd8",
      "Nf3",
      "e5",
      "Nxe5",
      "Nf6",
      "Nf3",
      "Be7",
    ].entries()) {
      await order(i % 2 ? guest : host, san);
      await expect((i % 2 ? host : guest).locator("output")).toHaveText(
        i % 2 ? "Dawn to move" : "Veil to move",
      );
    }
    const crop = { x: 449, y: 261, width: 240, height: 126 };
    const before = await settledBoard(host, crop);
    await guest.reload();
    await expect(guest.locator("#seat")).toContainText("Veil · Connected", {
      timeout: 15000,
    });
    await guest.click("#flip");
    const after = await settledBoard(guest, crop);
    expect(after.equals(before)).toBe(true);
    await order(host, "d4");
    await expect(guest.locator("output")).toHaveText("Veil to move");
  } finally {
    await host.close();
    await guest.close();
  }
});

test("reconnect a dropped seat and apply an acknowledged command only once", async ({
  browser,
}) => {
  const { host, guest } = await players(browser);
  let disconnect: (() => Promise<void>) | undefined;
  await guest.routeWebSocket("**/live", (ws) => {
    const server = ws.connectToServer();
    disconnect = async () => {
      await server.close();
      await ws.close();
    };
  });
  await guest.reload();
  await expect(guest.locator("#seat")).toContainText("Connected", {
    timeout: 15000,
  });
  await disconnect!();
  await expect(guest.locator("#notice")).toContainText("Reconnecting");
  await expect(guest.locator("#seat")).toContainText("Connected", {
    timeout: 15000,
  });
  const states = await host.evaluate(async () => {
    const url = new URL(
      "/api/rooms/" + new URL(location.href).searchParams.get("room") + "/live",
      location.href,
    );
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const socket = new WebSocket(url);
    const packet = JSON.stringify({
      version: 0,
      id: crypto.randomUUID(),
      action: { kind: "move", move: { from: "e2", to: "e4", expectedPly: 0 } },
    });
    const versions: number[] = [];
    return await new Promise<number[]>((resolve, reject) => {
      socket.onerror = () => reject(Error("Socket unavailable"));
      socket.onmessage = (e) => {
        const state = JSON.parse(e.data);
        if (state.error) {
          reject(Error(state.error));
          return;
        }
        versions.push(state.version);
        if (versions.length === 3) {
          socket.close();
          resolve(versions);
        } else socket.send(packet);
      };
    });
  });
  expect(states).toEqual([0, 1, 1]);
  await expect(guest.locator("output")).toHaveText("Veil to move");
  await order(guest, "d5");
  await expect(host.locator("output")).toHaveText("Dawn to move");
  await host.close();
  await guest.close();
});

test("rematch keeps the room, swaps sides and clears the finished game", async ({
  browser,
}) => {
  const { host, guest } = await players(browser);
  try {
    const url = host.url();
    await order(host, "e4");
    await expect(guest.locator("output")).toHaveText("Veil to move");
    await guest.click("#journal");
    await guest.click("#resign");
    await guest.click("#confirm");
    await expect(host.locator("output")).toHaveText("Dawn wins");
    await host.click("#rematch");
    await expect(host.locator("#replay-detail")).toContainText("command Veil");
    await host.click("#respond");
    await expect(guest.locator("#rematch")).toHaveText("Rematch?");
    await guest.reload();
    await expect(guest.locator("#rematch")).toHaveText("Rematch?", {
      timeout: 15000,
    });
    await guest.click("#rematch");
    await guest.click("#refuse");
    await expect(host.locator("#rematch")).toHaveText("Rematch");
    await host.click("#journal");
    await expect(host.locator("#moves")).toContainText("e4");
    await guest.click("#rematch");
    await guest.click("#respond");
    await expect(host.locator("#rematch")).toHaveText("Rematch?");
    await expect(host.locator("#ledger")).toBeVisible();
    await host.keyboard.press("Escape");
    await host.click("#map");
    await host.click("#rematch");
    await host.click("#respond");
    for (const page of [host, guest]) {
      await expect(page.locator("output")).toHaveText("Dawn to move");
      await expect(page.locator("#rematch")).toBeHidden();
      await expect(page.locator("#seat")).toContainText(
        page === host ? "Veil · Connected" : "Dawn · Connected",
      );
      expect(page.url()).toBe(url);
    }
    const corner = host.locator('#diagram [data-square="h1"]');
    await expect(corner).toHaveCSS("grid-row-start", "1");
    await expect(corner).toHaveCSS("grid-column-start", "1");
    await host.reload();
    await expect(host.locator("#seat")).toContainText("Veil · Connected", {
      timeout: 15000,
    });
    await host.click("#journal");
    await expect(host.locator("#entry")).toBeHidden();
    await expect(host.locator("#moves li")).toHaveCount(0);
    await host.keyboard.press("Escape");
    await order(guest, "d4");
    await expect(host.locator("output")).toHaveText("Veil to move");
    await order(host, "d5");
    await expect(guest.locator("output")).toHaveText("Dawn to move");
  } finally {
    await host.close();
    await guest.close();
  }
});

test("a lost WebGL context switches to Map and rejoins the current position after restoration", async ({
  browser,
}) => {
  const { host, guest } = await players(browser);
  const errors: string[] = [];
  host.on("pageerror", (e) => errors.push(e.message));
  try {
    await expect(host.locator("#general")).toBeEnabled({ timeout: 15000 });
    await order(host, "e4");
    await expect(host.locator("#skip")).toBeVisible();
    const device = await host.evaluateHandle(() => {
      const gl = document.querySelector("canvas")!.getContext("webgl2")!;
      const extension = gl.getExtension("WEBGL_lose_context");
      if (!extension) throw Error("Missing context loss extension");
      extension.loseContext();
      return extension;
    });
    await expect(host.locator("#diagram")).toBeVisible();
    await expect(host.locator("#skip")).toBeHidden();
    await expect(host.locator("#general")).toBeDisabled();
    await expect(host.locator('[data-square="e4"]')).toHaveAccessibleName(
      "e4, Dawn pawn, destination",
    );
    await expect(guest.locator("output")).toHaveText("Veil to move");
    await order(guest, "d5");
    await expect(host.locator("output")).toHaveText("Dawn to move");
    await host.click('[data-square="e4"]');
    await host.click('[data-square="d5"]');
    await expect(guest.locator("output")).toHaveText("Veil to move");
    await order(guest, "Qxd5");
    await expect(host.locator("output")).toHaveText("Dawn to move");
    await host.click('[data-square="b1"]');
    await device.evaluate((extension) => extension.restoreContext());
    await expect(host.locator("#general")).toBeEnabled({ timeout: 15000 });
    await expect(host.locator("#diagram")).toBeVisible();
    await expect(host.locator('[data-square="c3"]')).toHaveAccessibleName(
      /legal move/,
    );
    await host.click("#general");
    await guest.click("#flip");
    const center = { x: 510, y: 261, width: 240, height: 126 };
    const recovered = await settledBoard(host, center);
    const reference = await settledBoard(guest, center);
    expect(recovered.equals(reference)).toBe(true);
    await host.click("#map");
    await host.click('[data-square="c3"]');
    await expect(guest.locator("output")).toHaveText("Veil to move");
    await guest.click("#journal");
    await expect(guest.locator("#moves li span:not(:first-child)")).toHaveText([
      "e4",
      "d5",
      "exd5",
      "Qxd5",
      "Nc3",
    ]);
    expect(errors).toEqual([]);
  } finally {
    await host.close();
    await guest.close();
  }
});
