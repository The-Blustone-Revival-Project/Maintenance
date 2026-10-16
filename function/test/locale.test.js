import assert from "node:assert/strict";
import test from "node:test";
import { createMaintenanceUrl, resolveLocale } from "../src/locale.js";

const cases = [
  ["en_US", "en"],
  [" EN-us ", "en"],
  ["ja_JP", "ja"],
  ["JA-jp", "ja"],
  ["ko_KR", "ko"],
  ["zh", "zh-CN"],
  ["zh_CN", "zh-CN"],
  ["zh-SG", "zh-CN"],
  ["zh-Hans-SG", "zh-CN"],
  ["zh_TW", "zh-TW"],
  ["zh-HK", "zh-TW"],
  ["zh-Hant-HK", "zh-TW"],
  ["fr_FR", "en"],
  ["", "en"],
  [undefined, "en"],
];

for (const [locale, expected] of cases) {
  test(`resolves ${String(locale)} to ${expected}`, () => {
    assert.equal(resolveLocale(locale), expected);
  });
}

test("creates an HTTPS static website URL", () => {
  assert.equal(
    createMaintenanceUrl("https://maintenance.example.com/", "ja"),
    "https://maintenance.example.com/ja/index.html",
  );
});

test("rejects an HTTP maintenance site URL", () => {
  assert.throws(
    () => createMaintenanceUrl("http://example.invalid", "en"),
    /must use HTTPS/,
  );
});