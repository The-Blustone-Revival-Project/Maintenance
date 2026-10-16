import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const triggerPath = new URL(
  "../src/functions/exchangeSharedSecret.js",
  import.meta.url,
);

test("registers POST at the shared-secret Exchange route", async () => {
  const source = await readFile(triggerPath, "utf8");

  assert.match(source, /methods:\s*\["POST"\]/);
  assert.match(source, /route:\s*"shared_secret\/Exchange"/);
  assert.match(source, /withRateLimit\(exchangeSharedSecret/);
});