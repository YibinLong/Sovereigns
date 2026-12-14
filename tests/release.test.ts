import {
  mkdtempSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, expect } from "vitest";
import { release } from "../tools/release";

test("retain one successful client across failed deployments and retire old bundles", () => {
  const root = mkdtempSync(join(tmpdir(), "sovereigns-release-"));
  const cache = join(root, "cache");
  function build(id: string) {
    const dir = join(root, id);
    mkdirSync(dir);
    writeFileSync(join(dir, "index-" + id + ".js"), id);
    writeFileSync(join(dir, "style-" + id + ".css"), id);
    writeFileSync(join(dir, "settings.json"), "{}");
    return dir;
  }
  try {
    const first = build("aaaaaaaa");
    release(first, cache, () => {});
    const failed = build("bbbbbbbb");
    expect(() =>
      release(failed, cache, () => {
        throw Error("offline");
      }),
    ).toThrow("offline");
    const next = build("cccccccc");
    release(next, cache, () =>
      expect(readdirSync(next).sort()).toEqual([
        "index-aaaaaaaa.js",
        "index-cccccccc.js",
        "settings.json",
        "style-aaaaaaaa.css",
        "style-cccccccc.css",
      ]),
    );
    const last = build("dddddddd");
    release(last, cache, () =>
      expect(readdirSync(last).sort()).toEqual([
        "index-cccccccc.js",
        "index-dddddddd.js",
        "settings.json",
        "style-cccccccc.css",
        "style-dddddddd.css",
      ]),
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
