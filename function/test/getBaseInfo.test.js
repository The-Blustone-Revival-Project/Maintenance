// SPDX-License-Identifier: GPL-3.0-only
import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { HttpRequest } from "@azure/functions";
import { getBaseInfo } from "../src/getBaseInfo.js";

beforeEach(() => {
  process.env.PV_SERVICE_URL = "http://api.example.com";
  process.env.PV_WEB_BASE_URL = "https://pages.example.com";
  process.env.MAINTENANCE_SITE_BASE_URL = "https://pages.example.com";
  delete process.env.COUNTRY_CODE;
});

function request(form = { app_code: "_SR", lang: "en", res_ver: "123" }) {
  return new HttpRequest({
    method: "POST", url: "https://function.example.com/launcher/GetBaseInfo",
    headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
    body: { string: new URLSearchParams(form).toString() },
  });
}

test("matches the documented PV maintenance envelope and numeric field types", async () => {
  const response = await getBaseInfo(request({ app_code: "_SR", lang: "ja", res_ver: "123" }));
  const api = readFileSync(new URL("../../docs/API.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const expected = JSON.parse(api.match(/```json\n([\s\S]*?)\n```/)[1]);
  assert.equal(response.status, 200);
  assert.equal(response.headers["Cache-Control"], "no-store");
  assert.deepEqual(response.jsonBody, expected);
});

test("never echoes installed resource versions or device identifiers", async () => {
  for (const res_ver of ["0", "123", "18446744073709551615"]) {
    const response = await getBaseInfo(request({ app_code: "_SR", lang: "en", res_ver, dvc_id: "private-device-marker" }));
    assert.equal(response.jsonBody.ret_data.res_ver, 0);
    assert.ok(!JSON.stringify(response).includes("private-device-marker"));
  }
});

test("prefers in-game language over device locale and supports native Chinese codes", async () => {
  for (const [lang, directory] of [["en", "en"], ["ko", "ko"], ["ja", "ja"], ["zh", "zh-CN"], ["zh-hant", "zh-TW"]]) {
    const response = await getBaseInfo(request({ app_code: "_SR", lang, locale: "ja_JP" }));
    const urls = response.jsonBody.ret_data.url_list;
    assert.equal(urls.find(x => x.url_key === "maintenance").address, `https://pages.example.com/${directory}/maintenance.html`);
    assert.equal(urls.find(x => x.url_key === "email_login").address, `https://pages.example.com/${directory}/login.html`);
  }
});

test("uses locale only for absent/empty lang and otherwise falls back to English", async () => {
  for (const [fields, directory] of [[{ locale: "ko_KR" }, "ko"], [{ lang: "", locale: "ja_JP" }, "ja"], [{ lang: "unknown", locale: "ja_JP" }, "en"], [{}, "en"]]) {
    const response = await getBaseInfo(request({ app_code: "_SR", ...fields }));
    assert.match(response.jsonBody.ret_data.url_list.find(x => x.url_key === "maintenance").address, new RegExp(`/${directory}/maintenance.html$`));
  }
});

test("preserves configured release prefixes and permits an HTTP native origin", async () => {
  process.env.MAINTENANCE_SITE_BASE_URL = "https://storage.example.com/release/123/";
  process.env.COUNTRY_CODE = "JP";
  const response = await getBaseInfo(request());
  assert.equal(response.jsonBody.ret_data.pv_url, "http://api.example.com");
  assert.equal(response.jsonBody.ret_data.country_code, "JP");
  assert.equal(response.jsonBody.ret_data.url_list.find(x => x.url_key === "maintenance").address, "https://storage.example.com/release/123/en/maintenance.html");
});

test("rejects unsupported methods, content types, duplicate keys and wrong applications", async () => {
  assert.equal((await getBaseInfo({ method: "PUT" })).status, 405);
  const json = new HttpRequest({ method: "POST", url: "https://example.com", headers: { "content-type": "application/json" }, body: { string: "{}" } });
  assert.equal((await getBaseInfo(json)).jsonBody.result_code, 2);
  assert.equal((await getBaseInfo(request({ app_code: "other" }))).jsonBody.result_code, 2);
  assert.equal((await getBaseInfo(request({ app_code: "_SR", lang: "en\0" }))).jsonBody.result_code, 2);
  const duplicate = request();
  duplicate.text = async () => "app_code=_SR&lang=en&lang=ko";
  assert.equal((await getBaseInfo(duplicate)).jsonBody.result_code, 2);
});

test("rejects oversized input and unreadable bodies", async () => {
  assert.equal((await getBaseInfo(request({ app_code: "_SR", extra: "x".repeat(65536) }))).status, 413);
  const broken = request();
  broken.text = async () => { throw new Error("private-body-marker"); };
  const response = await getBaseInfo(broken);
  assert.equal(response.jsonBody.result_code, 2);
  assert.ok(!JSON.stringify(response).includes("private-body-marker"));
});

test("configuration errors reveal no settings and do not leak between calls", async () => {
  for (const [key, value] of [["PV_SERVICE_URL", ""], ["PV_WEB_BASE_URL", "http://insecure.example.com"], ["MAINTENANCE_SITE_BASE_URL", "https://user:secret@example.com"]]) {
    const original = process.env[key];
    process.env[key] = value;
    const response = await getBaseInfo(request());
    assert.equal(response.status, 500);
    assert.ok(!JSON.stringify(response).includes(value || "missing-setting-marker"));
    process.env[key] = original;
    assert.equal((await getBaseInfo(request())).jsonBody.result_code, 1002);
  }
});

test("the project contains exactly one function registration", () => {
  assert.deepEqual(readdirSync(new URL("../src/functions/", import.meta.url)), ["getBaseInfo.js"]);
});

test("GET probes response construction without parsing or exposing caller input", async () => {
  const response = await getBaseInfo({ method: "GET", text() { throw Error("must not read body"); } });
  assert.equal(response.status, 200);
  assert.deepEqual(response.jsonBody, { status: "ok" });
  assert.equal(response.headers["X-Blustone-Discovery-Origin"], "maintenance-function");
  process.env.PV_SERVICE_URL = "";
  const unhealthy = await getBaseInfo({ method: "GET" });
  assert.equal(unhealthy.status, 503);
  assert.deepEqual(unhealthy.jsonBody, { status: "unavailable" });
});
