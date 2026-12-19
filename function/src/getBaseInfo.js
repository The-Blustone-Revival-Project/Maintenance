// SPDX-License-Identifier: GPL-3.0-only
import { createMaintenanceUrl, resolveLocale } from "./locale.js";

const headers = {
  "Cache-Control": "no-store",
  "X-Blustone-Discovery-Origin": "maintenance-function",
};
const MAX_BODY_BYTES = 64 * 1024;

function configuredUrl(value, name, protocols) {
  const url = new URL(String(value || "").trim());
  if (!protocols.includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new TypeError(`Invalid ${name}.`);
  }
  return url.toString().replace(/\/+$/, "");
}

// An empty world list and resource version zero keep the client in maintenance
// without starting a resource download. Numeric flags follow the PV wire format.
export function createBaseInfoResponse(language, env = process.env) {
  const pv = configuredUrl(env.PV_SERVICE_URL, "PV_SERVICE_URL", ["http:", "https:"]);
  const web = configuredUrl(env.PV_WEB_BASE_URL, "PV_WEB_BASE_URL", ["https:"]);
  const maintenance = createMaintenanceUrl(env.MAINTENANCE_SITE_BASE_URL, language);
  const entry = (url_key, address, param_format = "") => ({ url_key, address, param_format });
  return {
    result_code: 1002,
    ret_data: {
      app_srv_list: [],
      app_srv_name_list: [],
      auto_login: 1,
      client_option: [],
      country_code: env.COUNTRY_CODE || "US",
      forced_update: 0,
      hash_tag: [],
      pv_url: pv,
      res_ver: 0,
      sns_list: [0],
      state: 1,
      url_list: [
        entry("_SR", web), entry("Main", web), entry("auth", web),
        entry("maintenance", maintenance),
        entry("email_login", `${web}/${language}/login.html`, "?app_code=%s&market=%d&lang=%s"),
      ],
    },
  };
}

export async function getBaseInfo(request) {
  // Front Door supports GET/HEAD probes, not POST. Keep one registered route:
  // GET checks that the configured maintenance response can actually be built;
  // native clients continue to POST the original discovery contract below.
  if (request.method === "GET") {
    try {
      createBaseInfoResponse("en");
      return { status: 200, headers, jsonBody: { status: "ok" } };
    } catch {
      return { status: 503, headers, jsonBody: { status: "unavailable" } };
    }
  }
  if (request.method !== "POST") return { status: 405, headers: { ...headers, Allow: "GET, POST" } };
  const contentType = request.headers.get("content-type") || "";
  if (contentType.split(";", 1)[0].trim().toLowerCase() !== "application/x-www-form-urlencoded") {
    return { status: 200, headers, jsonBody: { result_code: 2, ret_data: {} } };
  }
  let form;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) return { status: 413, headers };
    form = new URLSearchParams(body);
    for (const key of new Set(form.keys())) {
      if (form.getAll(key).length !== 1 || form.get(key).includes("\0")) throw new TypeError("Invalid form");
    }
    if (form.get("app_code") !== "_SR") throw new TypeError("Invalid app code");
  } catch {
    return { status: 200, headers, jsonBody: { result_code: 2, ret_data: {} } };
  }
  // In-game language takes precedence over device locale. Device metadata is
  // deliberately excluded from responses and application logs.
  const language = resolveLocale(form.get("lang")?.trim() || form.get("locale"));
  try {
    return { status: 200, headers, jsonBody: createBaseInfoResponse(language) };
  } catch {
    return { status: 500, headers, jsonBody: { error: "Maintenance discovery is not configured correctly." } };
  }
}
