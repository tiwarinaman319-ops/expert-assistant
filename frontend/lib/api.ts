export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "http://localhost:8000";

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export interface ApiFetchOptions extends RequestInit {
  params?: QueryParams;
  timeoutMs?: number;
}

export class ApiError extends Error {
  readonly status: number;
  readonly data?: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

function buildUrl(path: string, params?: QueryParams): string {
  const baseUrl = /^https?:\/\//i.test(path)
    ? path
    : `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;

  if (!params) {
    return baseUrl;
  }

  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      searchParams.set(key, String(value));
    }
  }

  const queryString = searchParams.toString();
  if (!queryString) {
    return baseUrl;
  }

  return `${baseUrl}${baseUrl.includes("?") ? "&" : "?"}${queryString}`;
}

function isRawBody(body: BodyInit | null | undefined): boolean {
  if (body == null) return false;
  return (
    (typeof FormData !== "undefined" && body instanceof FormData) ||
    (typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) ||
    (typeof Blob !== "undefined" && body instanceof Blob) ||
    (typeof ReadableStream !== "undefined" && body instanceof ReadableStream) ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body)
  );
}

function extractErrorMessage(errBody: unknown, status: number): string {
  if (errBody && typeof errBody === "object") {
    const record = errBody as Record<string, unknown>;

    if (typeof record.detail === "string" && record.detail.trim()) {
      return record.detail;
    }

    if (Array.isArray(record.detail)) {
      const messages = record.detail
        .map((item) =>
          item && typeof item === "object" && "msg" in item && typeof item.msg === "string"
            ? item.msg
            : null
        )
        .filter((msg): msg is string => Boolean(msg));

      if (messages.length > 0) {
        return messages.join(", ");
      }
    }

    if (typeof record.message === "string" && record.message.trim()) {
      return record.message;
    }
  }

  return `Request failed with status ${status}`;
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const {
    params,
    timeoutMs,
    signal: externalSignal,
    credentials = "include",
    headers: rawHeaders,
    ...fetchOptions
  } = options;

  const headers = new Headers(rawHeaders);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  const hasBody = fetchOptions.body !== undefined && fetchOptions.body !== null;
  if (hasBody && !isRawBody(fetchOptions.body) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let controller: AbortController | undefined;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let onExternalAbort: (() => void) | undefined;

  if (timeoutMs !== undefined) {
    controller = new AbortController();
    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort(externalSignal.reason);
      } else {
        onExternalAbort = () => controller?.abort(externalSignal.reason);
        externalSignal.addEventListener("abort", onExternalAbort, { once: true });
      }
    }
    timeoutId = setTimeout(
      () => controller?.abort(new Error("Request timed out")),
      timeoutMs
    );
  }

  try {
    const res = await fetch(buildUrl(path, params), {
      ...fetchOptions,
      headers,
      credentials,
      signal: controller ? controller.signal : externalSignal,
    });

    if (!res.ok) {
      const contentType = res.headers.get("content-type") ?? "";
      const errBody = contentType.includes("json")
        ? await res.json().catch(() => null)
        : await res.text().catch(() => null);

      throw new ApiError(extractErrorMessage(errBody, res.status), res.status, errBody);
    }

    if (
      res.status === 204 ||
      res.status === 205 ||
      res.headers.get("content-length") === "0"
    ) {
      return undefined as T;
    }

    const contentType = res.headers.get("content-type") ?? "";
    if (contentType.includes("json")) {
      return (await res.json()) as T;
    }

    const text = await res.text();
    if (!text) {
      return undefined as T;
    }

    return text as unknown as T;
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
    if (externalSignal && onExternalAbort) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}