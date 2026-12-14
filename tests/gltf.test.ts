import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test.each(["court", "sovereigns"])(
  "%s uses only registered glTF features",
  (name) => {
    const bytes = readFileSync("public/" + name + ".glb");
    // The first GLB chunk contains the JSON manifest after its 8-byte header.
    const length = bytes.readUInt32LE(12);
    const manifest = JSON.parse(bytes.toString("utf8", 20, 20 + length));
    expect(manifest.asset.version).toBe("2.0");
    expect(manifest.extensionsUsed ?? []).toEqual([]);
  },
);
