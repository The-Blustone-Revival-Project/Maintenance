import assert from "node:assert/strict";
import test from "node:test";
import { createPublishArguments } from "./deploy-function-arguments.js";

test("places the Function App name before publish options", () => {
  assert.deepEqual(createPublishArguments(["example-function-app"]), [
    "azure",
    "functionapp",
    "publish",
    "example-function-app",
    "--javascript",
  ]);
});

test("preserves additional publish options after the language", () => {
  assert.deepEqual(createPublishArguments(["example-function-app", "--force"]), [
    "azure",
    "functionapp",
    "publish",
    "example-function-app",
    "--javascript",
    "--force",
  ]);
});

test("requires a Function App name", () => {
  assert.throws(
    () => createPublishArguments([]),
    /npm run deploy:function -- <function-app-name>/,
  );
  assert.throws(
    () => createPublishArguments(["--force"]),
    /npm run deploy:function -- <function-app-name>/,
  );
});