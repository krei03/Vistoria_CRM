const TOKEN_STORAGE_KEY = "token";
const LEGACY_TOKEN_STORAGE_KEY = "vistoria-token";
const SESSION_STORAGE_KEY = "vistoria-session";

function isAuthToken(value) {
  const parts = String(value || "").trim().split(".");
  return (
    (parts.length === 2 || parts.length === 3) &&
    parts.every((part) => /^[A-Za-z0-9_-]+$/.test(part))
  );
}

export function getToken() {
  const primaryToken = localStorage.getItem(TOKEN_STORAGE_KEY) || "";
  const legacyToken = localStorage.getItem(LEGACY_TOKEN_STORAGE_KEY) || "";
  const candidate = primaryToken || legacyToken;

  if (!candidate) {
    return "";
  }

  if (!isAuthToken(candidate)) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
    return "";
  }

  return candidate;
}

export function setToken(token) {
  if (!token) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
    return;
  }

  if (!isAuthToken(token)) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
    return;
  }

  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.setItem(LEGACY_TOKEN_STORAGE_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
}

export function getStoredSession() {
  const raw = localStorage.getItem(SESSION_STORAGE_KEY);

  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch (_error) {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    return null;
  }
}

export function setStoredSession(session) {
  if (!session) {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }

  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export function clearStoredSession() {
  localStorage.removeItem(SESSION_STORAGE_KEY);
}
