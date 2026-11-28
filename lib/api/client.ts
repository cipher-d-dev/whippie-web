/**
 * API client for whippie-web.
 *
 * Token strategy (matches the API contract):
 *   - Access token (15min JWT) stored in module-level memory — never localStorage.
 *   - Refresh token lives in an HTTP-only cookie — the browser sends it automatically.
 *   - On a 401 response the client attempts one silent refresh, then clears the
 *     auth state via the registered failure handler so the AuthProvider can
 *     redirect cleanly with router.replace() — no full-page reload.
 */

const API_BASE =
  process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:5000";

// ─── In-memory access token ───────────────────────────────────────────────────
let _accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  _accessToken = token;
}

export function getAccessToken(): string | null {
  return _accessToken;
}

// ─── Auth failure handler ─────────────────────────────────────────────────────
// Set by the AuthProvider so the client can clear React auth state (not just
// the module-level token) when the session expires. This avoids full-page
// reloads that cause infinite redirect loops.

type AuthFailureHandler = () => void;
let _authFailureHandler: AuthFailureHandler | null = null;

export function setAuthFailureHandler(handler: AuthFailureHandler | null) {
  _authFailureHandler = handler;
}

// ─── Error class ──────────────────────────────────────────────────────────────

export interface ApiFieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly errors?: ApiFieldError[]
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function applyApiErrors(
  err: ApiError,
  setError: (field: string, error: { type: string; message: string }) => void
): void {
  if (!err.errors?.length) return;
  for (const { field, message } of err.errors) {
    setError(field, { type: "server", message });
  }
}

// ─── Response handler ─────────────────────────────────────────────────────────

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `HTTP ${response.status}`;
    let errors: ApiFieldError[] | undefined;
    try {
      const body = (await response.json()) as {
        message?: string;
        errors?: ApiFieldError[];
      };
      if (body.message) message = body.message;
      if (Array.isArray(body.errors) && body.errors.length > 0) {
        errors = body.errors;
      }
    } catch {
      // ignore JSON parse failures
    }
    throw new ApiError(message, response.status, errors);
  }
  return response.json() as Promise<T>;
}

// ─── Silent refresh ───────────────────────────────────────────────────────────

let _refreshPromise: Promise<boolean> | null = null;

async function silentRefresh(): Promise<boolean> {
  if (_refreshPromise) return _refreshPromise;

  _refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });

      if (!res.ok) {
        setAccessToken(null);
        return false;
      }

      const body = (await res.json()) as { data?: { accessToken?: string } };
      const token = body.data?.accessToken;
      if (token) {
        setAccessToken(token);
        return true;
      }
      return false;
    } catch {
      setAccessToken(null);
      return false;
    } finally {
      _refreshPromise = null;
    }
  })();

  return _refreshPromise;
}

// ─── Core fetch wrapper ───────────────────────────────────────────────────────

interface RequestOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, headers = {} } = options;

  const makeHeaders = (): Record<string, string> => {
    const h: Record<string, string> = { "Content-Type": "application/json", ...headers };
    if (_accessToken) h["Authorization"] = `Bearer ${_accessToken}`;
    return h;
  };

  const makeInit = (): RequestInit => ({
    method,
    credentials: "include",
    headers: makeHeaders(),
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  let response = await fetch(`${API_BASE}${path}`, makeInit());

  // One silent retry on 401 — token may have expired
  if (response.status === 401 && _accessToken !== null) {
    const refreshed = await silentRefresh();

    if (refreshed) {
      response = await fetch(`${API_BASE}${path}`, makeInit());
    } else {
      // Refresh failed — notify the AuthProvider so it can clear React state
      // and redirect via router.replace() instead of a full-page reload.
      if (_authFailureHandler) {
        _authFailureHandler();
      }
      throw new ApiError("Session expired. Please log in again.", 401);
    }
  }

  return handleResponse<T>(response);
}

// ─── Public helpers ───────────────────────────────────────────────────────────

export function apiGet<T>(path: string): Promise<T> {
  return request<T>(path, { method: "GET" });
}

export function apiPost<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, { method: "POST", body });
}

export function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, { method: "PATCH", body });
}

export function apiPut<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, { method: "PUT", body });
}

export function apiDelete<T>(path: string): Promise<T> {
  return request<T>(path, { method: "DELETE" });
}

// ─── Authenticated binary download (e.g. face photos) ─────────────────────────
// <img src> can't send the Bearer token, so images behind auth are fetched
// here and shown from an object URL.

export async function apiGetBlob(path: string): Promise<Blob> {
  const go = () =>
    fetch(`${API_BASE}${path}`, {
      credentials: "include",
      headers: _accessToken ? { Authorization: `Bearer ${_accessToken}` } : {},
    });
  let res = await go();
  if (res.status === 401 && (await silentRefresh())) res = await go();
  if (!res.ok) throw new ApiError(res.status === 404 ? "Not found" : "Couldn't load the image", res.status, []);
  return res.blob();
}

// ─── Raw file upload (chat attachments) ───────────────────────────────────────
// Sends the file's bytes as the body, so large files don't hit the JSON limit.

export async function apiUploadFile<T>(path: string, file: Blob): Promise<T> {
  const go = () =>
    fetch(`${API_BASE}${path}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/octet-stream", ...(_accessToken ? { Authorization: `Bearer ${_accessToken}` } : {}) },
      body: file,
    });
  let res = await go();
  if (res.status === 401 && (await silentRefresh())) res = await go();
  return handleResponse<T>(res);
}

/** The most useful thing to show for a failed request: the server's reason, plus the first field problem. */
export function errorText(err: unknown, fallback = "Couldn't save. Try again."): string {
  if (err instanceof ApiError) {
    const first = err.errors?.[0];
    if (first && !err.message.includes(first.message)) {
      const field = first.field.replace(/^(body|query|params)\./, "").replace(/([A-Z])/g, " $1").toLowerCase();
      return `${err.message === `HTTP ${err.status}` ? "" : `${err.message}: `}${field} – ${first.message}`;
    }
    if (err.status === 0 || /fetch|network/i.test(err.message)) return "Can't reach Whippie. It may be starting up; try again in a minute.";
    return err.message || fallback;
  }
  if (err instanceof Error && /fetch|network|load failed/i.test(err.message)) return "Can't reach Whippie. It may be starting up; try again in a minute.";
  return (err as Error)?.message || fallback;
}
