import { createMaintenanceUrl, resolveLocale } from "./locale.js";

const requireHttpsUrl = (value, settingName) => {
  const url = new URL(String(value || "").trim());
  if (url.protocol !== "https:") {
    throw new TypeError(`${settingName} must use HTTPS.`);
  }
  return url.toString();
};

export const createBaseInfoResponse = (maintenanceUrl, pvServiceUrl) => ({
  result_code: 1,
  ret_data: {
    result_code: 1002,
    pv_url: pvServiceUrl,
    res_ver: 0,
    url_list: [
      {
        url_key: "maintenance",
        address: maintenanceUrl,
        param_format: "",
      },
    ],
    auto_login: true,
    client_option: [],
    hash_tag: [],
  },
});

const getRequestedLocale = async (request) => {
  const queryLocale = request.query.get("locale");
  if (queryLocale !== null) return queryLocale;

  try {
    const formData = await request.formData();
    return formData.get("locale");
  } catch {
    return null;
  }
};

export const getBaseInfo = async (request) => {
  try {
    const language = resolveLocale(await getRequestedLocale(request));
    const maintenanceUrl = createMaintenanceUrl(
      process.env.MAINTENANCE_SITE_BASE_URL,
      language,
    );
    const pvServiceUrl = requireHttpsUrl(
      process.env.PV_SERVICE_URL,
      "PV_SERVICE_URL",
    );

    return {
      status: 200,
      jsonBody: createBaseInfoResponse(maintenanceUrl, pvServiceUrl),
      headers: {
        "Cache-Control": "no-store",
      },
    };
  } catch (error) {
    return {
      status: 500,
      jsonBody: {
        error: "The launcher response is not configured correctly.",
      },
      headers: {
        "Cache-Control": "no-store",
      },
    };
  }
};
