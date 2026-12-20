const API_BASE = (import.meta.env.VITE_API_URL || "/api/v1").replace(/\/$/, "");
let accessToken = null;
let refreshPromise = null;
const publicAuthPaths = new Set([
  "/auth/login",
  "/auth/refresh",
  "/auth/logout",
  "/auth/registration-options",
  "/auth/register",
  "/auth/register/verify",
  "/auth/register/resend",
  "/auth/invitations",
  "/auth/invitations/accept",
]);
const isPublicAuthPath = (path) => {
  const pathname = path.split("?")[0];
  return publicAuthPaths.has(pathname) || pathname.startsWith("/auth/invitations/");
};

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function setAccessToken(token) {
  accessToken = token || null;
}

async function send(path, options = {}, retry = true) {
  const headers = new Headers(options.headers || {});
  headers.set("X-Requested-With", "dairytrace");
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (accessToken && !isPublicAuthPath(path)) headers.set("Authorization", `Bearer ${accessToken}`);

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (response.status === 401 && retry && accessToken && !isPublicAuthPath(path)) {
    const refreshed = await refreshAccessToken();
    if (refreshed) return send(path, options, false);
  }

  let payload = null;
  if (response.status !== 204) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && !isPublicAuthPath(path)) {
      accessToken = null;
      window.dispatchEvent(new Event("dairyflow:session-expired"));
    }
    throw new ApiError(
      payload?.error?.message || `Request failed (${response.status})`,
      response.status,
      payload?.error?.code,
    );
  }
  return payload?.data ?? null;
}

async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = send("/auth/refresh", { method: "POST" }, false)
      .then((data) => {
        accessToken = data?.accessToken || null;
        return Boolean(accessToken);
      })
      .catch(() => {
        accessToken = null;
        return false;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export function apiRequest(path, { method = "GET", body, ...options } = {}) {
  return send(path, {
    ...options,
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

export async function restoreSession() {
  return refreshAccessToken();
}

export async function loginRequest(email, password) {
  const data = await send("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  }, false);
  accessToken = data?.accessToken || null;
  return data?.user || null;
}

export async function logoutRequest() {
  try {
    await send("/auth/logout", { method: "POST" }, false);
  } finally {
    accessToken = null;
  }
}
