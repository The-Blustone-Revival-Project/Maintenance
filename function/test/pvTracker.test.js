import assert from "node:assert/strict";
import test from "node:test";
import { recordCheckPoint, recordInstall } from "../src/pvTracker.js";

test("RecordInstall returns an empty 200 OK response", async () => {
  assert.deepEqual(await recordInstall(), { status: 200 });
});

test("record_check_point returns an empty 200 OK response", async () => {
  assert.deepEqual(await recordCheckPoint(), { status: 200 });
});