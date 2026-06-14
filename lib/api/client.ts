"use client";

import { authStorage, type AdminUser } from "@/lib/auth/storage";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5001";

export type ApiEnvelope<T> = {
  success: boolean;
  statusCode: number;
  message: string;
  data?: T;
  meta?: unknown;
  errors?: Array<{ field?: string; message?: string }>;
};

class ApiError extends Error {
  statusCode: number;
  details?: unknown;

  constructor(message: string, statusCode: number, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

function toDisplayField(field: string): string {
  return field.replace(/^(body|query|params)\./, "");
}

function extractMeaningfulMessage(payload: unknown, statusCode: number): string {
  const envelope = (payload && typeof payload === "object" ? payload : {}) as ApiEnvelope<unknown>;
  const fallback = envelope?.message || `Request failed with status ${statusCode}`;
  const errors = Array.isArray(envelope?.errors) ? envelope.errors : [];

  if (errors.length === 0) return fallback;

  const formatted = errors
    .map((e) => {
      const msg = typeof e?.message === "string" ? e.message.trim() : "";
      if (!msg) return "";
      const field = typeof e?.field === "string" && e.field.trim() ? toDisplayField(e.field.trim()) : "";
      return field ? `${field}: ${msg}` : msg;
    })
    .filter(Boolean);

  if (formatted.length === 0) return fallback;

  const unique = Array.from(new Set(formatted));
  const topErrors = unique.slice(0, 3).join(" | ");
  return fallback === "Validation failed" ? topErrors : `${fallback} (${topErrors})`;
}

let refreshPromise: Promise<void> | null = null;

async function refreshAccessToken(): Promise<void> {
  const refreshToken = authStorage.getRefreshToken();
  if (!refreshToken) {
    authStorage.clearSession();
    throw new ApiError("Missing refresh token", 401);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v1/auth/refresh-token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
  } catch {
    throw new ApiError("Cannot reach server. Please check your internet connection.", 0);
  }

  const payload = (await response.json().catch(() => ({}))) as ApiEnvelope<{
    accessToken: string;
    refreshToken: string;
    user: AdminUser;
  }>;

  if (!response.ok || !payload?.data?.accessToken || !payload?.data?.refreshToken) {
    authStorage.clearSession();
    throw new ApiError(extractMeaningfulMessage(payload, response.status || 401), response.status || 401, payload);
  }

  authStorage.setSession(
    payload.data.accessToken,
    payload.data.refreshToken,
    payload.data.user
  );
}

/**
 * Full JSON envelope (preserves `meta.pagination` for paginated list endpoints).
 */
export async function apiRequestEnvelope<T = unknown>(
  path: string,
  init: RequestInit = {},
  opts: { auth?: boolean } = { auth: true }
): Promise<ApiEnvelope<T>> {
  const headers = new Headers(init.headers || {});
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }

  const accessToken = authStorage.getAccessToken();
  if (opts.auth !== false && accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const attempt = async (): Promise<Response> => {
    try {
      return await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
    } catch {
      throw new ApiError("Cannot reach server. Please check your internet connection.", 0);
    }
  };

  let response = await attempt();

  if (response.status === 401 && opts.auth !== false) {
    try {
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }
      await refreshPromise;

      const nextToken = authStorage.getAccessToken();
      if (nextToken) headers.set("Authorization", `Bearer ${nextToken}`);
      response = await attempt();
    } catch {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("auth:session-expired"));
      }
      throw new ApiError("Session expired. Please login again.", 401);
    }
  }

  if (response.status === 204) {
    return {
      success: true,
      statusCode: 204,
      message: "",
      data: undefined as T,
    };
  }

  const payload = (await response.json().catch(() => ({}))) as ApiEnvelope<T>;
  if (!response.ok || payload.success === false) {
    throw new ApiError(
      extractMeaningfulMessage(payload, response.status),
      response.status,
      payload
    );
  }

  return payload;
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  opts: { auth?: boolean } = { auth: true }
): Promise<T> {
  const payload = await apiRequestEnvelope<T>(path, init, opts);
  return (payload.data as T) ?? (undefined as T);
}

export { ApiError };
