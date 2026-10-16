import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const assertAnonymousPostRoute = async (relativePath, route, handlerName) => {
  const source = await readFile(new URL(relativePath, import.meta.url), "utf8");

  assert.match(source, /methods:\s*\["POST"\]/);
  assert.match(source, /authLevel:\s*"anonymous"/);
  assert.match(source, new RegExp(`route:\\s*"${route}"`));
  assert.match(source, new RegExp(`withRateLimit\\(${handlerName}`));
};

test("registers POST at the pv_tracker RecordInstall route", async () => {
  await assertAnonymousPostRoute(
    "../src/functions/recordInstall.js",
    "pv_tracker/RecordInstall",
    "recordInstall",
  );
});

test("registers POST at the pv_tracker record_check_point route", async () => {
  await assertAnonymousPostRoute(
    "../src/functions/recordCheckPoint.js",
    "pv_tracker/record_check_point",
    "recordCheckPoint",
  );
});