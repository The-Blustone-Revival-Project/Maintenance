import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const triggerPath = new URL("../src/functions/getBaseInfo.js", import.meta.url);

test("registers GET and POST at the launcher GetBaseInfo route", async () => {
  const source = await readFile(triggerPath, "utf8");

  assert.match(source, /methods:\s*\["GET",\s*"POST"\]/);
  assert.match(source, /route:\s*"launcher\/GetBaseInfo"/);
  assert.match(source, /withRateLimit\(getBaseInfo/);
});