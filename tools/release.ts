import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";

// Only Vite's immutable bundles can cross a deployment boundary. HTML,
// room state, configuration and unhashed public assets stay out of the cache.
const bundle = /^[a-zA-Z0-9_.-]+-[a-zA-Z0-9_-]{8}\.(js|css)$/;
type Assets = Record<string, string>;

export function release(assets: string, cacheDir: string, publish: () => void) {
  const current: Assets = {};
  for (const name of readdirSync(assets)) {
    if (bundle.test(name))
      current[name] = readFileSync(join(assets, name)).toString("base64");
  }
  if (
    !Object.keys(current).some(
      (name) => name.startsWith("index-") && name.endsWith(".js"),
    )
  )
    throw Error("Build the client before deploying.");
  mkdirSync(cacheDir, { recursive: true });
  const cache = join(cacheDir, "previous.gz");
  const pending = join(cacheDir, "pending.gz");
  if (existsSync(cache)) {
    const previous: Assets = JSON.parse(
      gunzipSync(readFileSync(cache)).toString("utf8"),
    );
    for (const [name, bytes] of Object.entries(previous)) {
      if (!bundle.test(name)) throw Error("Unexpected path in release cache.");
      if (current[name] === bytes) continue;
      writeFileSync(join(assets, name), Buffer.from(bytes, "base64"), {
        flag: "wx",
      });
    }
  }
  // Snapshot only this build, before invoking Wrangler. Failed uploads
  // leave the last successful cache intact. npm run deploy always builds fresh.
  writeFileSync(pending, gzipSync(JSON.stringify(current)));
  publish();
  renameSync(pending, cache);
}

if (import.meta.main) {
  release("dist/assets", ".tools/releases", () => {
    execFileSync(
      process.execPath,
      ["node_modules/wrangler/bin/wrangler.js", "deploy"],
      { stdio: "inherit" },
    );
  });
}
