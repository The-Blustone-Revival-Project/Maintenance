const simplifiedChineseRegions = new Set(["cn", "sg"]);
const traditionalChineseRegions = new Set(["tw", "hk", "mo"]);

export const resolveLocale = (value) => {
  const locale = String(value || "").trim().replace(/_/g, "-").toLowerCase();
  if (locale === "en" || locale.startsWith("en-")) return "en";
  if (locale === "ja" || locale.startsWith("ja-")) return "ja";
  if (locale === "ko" || locale.startsWith("ko-")) return "ko";

  const parts = locale.split("-").filter(Boolean);
  if (parts[0] !== "zh") return "en";
  if (parts.includes("hant") || parts.some((part) => traditionalChineseRegions.has(part))) return "zh-TW";
  if (parts.includes("hans") || parts.some((part) => simplifiedChineseRegions.has(part))) return "zh-CN";
  return "zh-CN";
};

export const createMaintenanceUrl = (baseUrl, language) => {
  const normalizedBaseUrl = String(baseUrl || "").trim().replace(/\/+$/, "");
  const parsedBaseUrl = new URL(`${normalizedBaseUrl}/`);
  if (parsedBaseUrl.protocol !== "https:" || parsedBaseUrl.username || parsedBaseUrl.password || parsedBaseUrl.search || parsedBaseUrl.hash) {
    throw new TypeError("MAINTENANCE_SITE_BASE_URL must use HTTPS.");
  }
  return new URL(`${language}/maintenance.html`, parsedBaseUrl).toString();
};
