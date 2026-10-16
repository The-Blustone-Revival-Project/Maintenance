import assert from "node:assert/strict";
import test from "node:test";
import { createBaseInfoResponse, getBaseInfo } from "../src/getBaseInfo.js";

const createRequest = (query = {}, form = {}) => ({
  query: new URLSearchParams(query),
  formData: async () => ({
    get: (name) => form[name] ?? null,
  }),
});

const configureEnvironment = () => {
  process.env.MAINTENANCE_SITE_BASE_URL = "https://maintenance.example.com";
  process.env.PV_SERVICE_URL = "https://api.example.com/pv2";
};

test("constructs the exact response with a locale-specific URL", async () => {
  configureEnvironment();
  const response = await getBaseInfo(createRequest({ locale: "ja_JP", lang: "en" }));

  assert.equal(response.status, 200);
  assert.equal(response.headers["Cache-Control"], "no-store");
  assert.deepEqual(response.jsonBody, {
    result_code: 1,
    ret_data: {
      result_code: 1002,
      pv_url: "https://api.example.com/pv2",
      res_ver: 0,
      url_list: [
        {
          url_key: "maintenance",
          address: "https://maintenance.example.com/ja/index.html",
          param_format: "",
        },
      ],
      auto_login: true,
      client_option: [],
      hash_tag: [],
    },
  });
});

test("defaults a missing locale to English and ignores unrelated parameters", async () => {
  process.env.MAINTENANCE_SITE_BASE_URL = "https://maintenance.example.com/site";
  process.env.PV_SERVICE_URL = "https://api.example.com/pv2";
  const response = await getBaseInfo(createRequest({ app_ver: "2801", lang: "ja" }));
  assert.equal(
    response.jsonBody.ret_data.url_list[0].address,
    "https://maintenance.example.com/site/en/index.html",
  );
});

test("reads locale from a form-urlencoded POST body", async () => {
  configureEnvironment();
  const response = await getBaseInfo(
    createRequest(
      {},
      {
        locale: "ko_KR",
        app_bundle_id: "base.apk",
      },
    ),
  );

  assert.equal(
    response.jsonBody.ret_data.url_list[0].address,
    "https://maintenance.example.com/ko/index.html",
  );
});

test("prefers the query-string locale over the form body", async () => {
  configureEnvironment();
  const response = await getBaseInfo(
    createRequest({ locale: "ja_JP" }, { locale: "ko_KR" }),
  );

  assert.equal(
    response.jsonBody.ret_data.url_list[0].address,
    "https://maintenance.example.com/ja/index.html",
  );
});

test("defaults to English when the request body is not form data", async () => {
  configureEnvironment();
  const response = await getBaseInfo({
    query: new URLSearchParams(),
    formData: async () => {
      throw new TypeError("Unsupported content type");
    },
  });

  assert.equal(
    response.jsonBody.ret_data.url_list[0].address,
    "https://maintenance.example.com/en/index.html",
  );
});

test("does not leak a previous request locale between responses", async () => {
  configureEnvironment();
  const japanese = await getBaseInfo(createRequest({ locale: "ja_JP" }));
  const korean = await getBaseInfo(createRequest({ locale: "ko_KR" }));
  assert.match(japanese.jsonBody.ret_data.url_list[0].address, /\/ja\/index\.html$/);
  assert.match(korean.jsonBody.ret_data.url_list[0].address, /\/ko\/index\.html$/);
});

test("constructs an independent response object for every call", () => {
  const first = createBaseInfoResponse(
    "https://example.invalid/en/index.html",
    "https://api.example.com/pv2",
  );
  const second = createBaseInfoResponse(
    "https://example.invalid/ja/index.html",
    "https://api.example.com/pv2",
  );

  first.ret_data.url_list[0].address = "changed";

  assert.deepEqual(second.ret_data.url_list, [
    {
      url_key: "maintenance",
      address: "https://example.invalid/ja/index.html",
      param_format: "",
    },
  ]);
});

test("returns 500 when the maintenance base URL is unavailable", async () => {
  delete process.env.MAINTENANCE_SITE_BASE_URL;
  process.env.PV_SERVICE_URL = "https://api.example.com/pv2";
  const response = await getBaseInfo(createRequest({ locale: "en_US" }));
  assert.equal(response.status, 500);
  assert.deepEqual(response.jsonBody, {
    error: "The launcher response is not configured correctly.",
  });
});

test("returns 500 when the PV service URL is unavailable", async () => {
  process.env.MAINTENANCE_SITE_BASE_URL = "https://maintenance.example.com";
  delete process.env.PV_SERVICE_URL;

  const response = await getBaseInfo(createRequest({ locale: "en_US" }));

  assert.equal(response.status, 500);
  assert.deepEqual(response.jsonBody, {
    error: "The launcher response is not configured correctly.",
  });
});
