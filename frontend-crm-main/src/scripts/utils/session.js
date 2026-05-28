import { API_BASE_URL } from "../config.js";
import { clearStoredSession, clearToken, getStoredSession, getToken, setStoredSession, setToken } from "./storage.js";

let currentSession = null;

function persistSession(session) {
  currentSession = session;
  setStoredSession(session);
  setToken(session?.token || "");
  return currentSession;
}

function normalizeSessionPayload(payload) {
  if (!payload) {
    return null;
  }

  const directToken = payload.token || payload.accessToken || payload.access_token || "";
  const directUser = payload.user || payload.usuario || null;

  if (directUser && directToken) {
    return {
      token: directToken,
      user: directUser,
    };
  }

  const nestedToken =
    payload.data?.token ||
    payload.data?.accessToken ||
    payload.data?.access_token ||
    "";
  const nestedUser = payload.data?.user || payload.data?.usuario || null;

  if (nestedUser && nestedToken) {
    return {
      token: nestedToken,
      user: nestedUser,
    };
  }

  return null;
}

async function requestJson(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || "Erro ao comunicar com a API.");
    error.status = response.status;
    error.response = data;
    throw error;
  }

  return data;
}

export function getCurrentSession() {
  return currentSession;
}

export function restoreSession() {
  const storedSession = getStoredSession();
  const token = getToken();

  if (!storedSession || !token) {
    logout();
    return null;
  }

  currentSession = {
    ...storedSession,
    token,
  };
  return currentSession;
}

export function logout() {
  currentSession = null;
  clearToken();
  clearStoredSession();
}

export async function login({ email, senha }) {
  if (!email || !senha) {
    throw new Error("Informe email e senha para continuar.");
  }

  const payload = await requestJson("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, senha }),
  });
  const normalized = normalizeSessionPayload(payload);

  if (!normalized) {
    throw new Error("Resposta de login invalida.");
  }

  localStorage.setItem("token", normalized.token);

  return persistSession(normalized);
}

export async function refreshProfile() {
  if (!currentSession) {
    return null;
  }

  try {
    const payload = await requestJson("/auth/me");
    const user = payload.user || payload.data?.user || payload.data || null;

    if (!user) {
      return currentSession;
    }

    return persistSession({
      ...currentSession,
      user,
    });
  } catch (_error) {
    logout();
    return null;
  }
}
