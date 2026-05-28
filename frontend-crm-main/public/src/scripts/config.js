function normalizeBaseUrl(value) {
  return String(value || "").trim().replace(/\/+$/, "");
}

function getBrowserWindow() {
  return typeof window !== "undefined" ? window : null;
}

function resolveApiBaseUrl() {
  const browserWindow = getBrowserWindow();
  const runtimeConfigUrl =
    browserWindow?.__APP_CONFIG__?.API_BASE_URL ||
    browserWindow?.__APP_CONFIG__?.FRONTEND_API_URL ||
    "";

  if (normalizeBaseUrl(runtimeConfigUrl)) {
    return normalizeBaseUrl(runtimeConfigUrl);
  }

  if (browserWindow && (browserWindow.location.protocol === "http:" || browserWindow.location.protocol === "https:")) {
    return normalizeBaseUrl(browserWindow.location.origin);
  }

  return "";
}

export const API_BASE_URL = resolveApiBaseUrl();
