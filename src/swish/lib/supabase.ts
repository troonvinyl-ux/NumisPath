import type { SupabaseClient } from '@supabase/supabase-js';
import {getBackend,SHARED_BACKEND_URL} from '@/lib/backend';
export const BACKEND_URL=SHARED_BACKEND_URL;
export function getSupabaseClient():SupabaseClient{return getBackend();}
export async function getSupabaseClientAsync():Promise<SupabaseClient>{return getBackend();}
// ---------------------------------------------------------------------------
// Edge Function caller — improved error diagnostics
// ---------------------------------------------------------------------------

export interface EdgeFunctionResult<T = unknown> {
  data: T | null;
  error: EdgeFunctionError | null;
}

export class EdgeFunctionError extends Error {
  public readonly fn: string;
  public readonly status: number;
  public readonly body: unknown;

  constructor(fn: string, status: number, message: string, body?: unknown) {
    super(message);
    this.name = 'EdgeFunctionError';
    this.fn   = fn;
    this.status = status;
    this.body  = body;
  }

  /** Safe string for display — never exposes credentials */
  get displayMessage(): string {
    const base = `[${this.fn}] ${this.message}`;
    if (this.status) return `${base} (HTTP ${this.status})`;
    return base;
  }
}

/**
 * Invoke an Edge Function with rich error diagnostics.
 * Captures function name, HTTP status, and structured error body.
 * Never exposes credentials in the error object.
 */
export async function callEdgeFunction<T = unknown>(
  fn: string,
  payload: Record<string, unknown>,
  client?: SupabaseClient | null,
  options?: {signal?: AbortSignal; headers?: Record<string, string>},
): Promise<EdgeFunctionResult<T>> {
  const sb = client || (await getSupabaseClientAsync());
  if (!sb) {
    return {
      data: null,
      error: new EdgeFunctionError(fn, 0, 'Backend not connected'),
    };
  }

  let invocation: Awaited<ReturnType<typeof sb.functions.invoke>>;
  try {
    invocation = await sb.functions.invoke(fn, { body: payload, ...options });
  } catch (cause) {
    // A rejected fetch (network/CORS/unreachable function) throws before the
    // SDK can return FunctionsHttpError. Convert it to a safe diagnostic result.
    const message = cause instanceof Error ? cause.message : 'Network request failed';
    console.error(`[SWISH] Edge Function "${fn}" could not be reached`, {
      message,
      backendHost: (() => { try { return new URL(BACKEND_URL).host; } catch { return 'unknown'; } })(),
    });
    return {
      data: null,
      error: new EdgeFunctionError(fn, 0, `Request could not reach the backend: ${message}`),
    };
  }
  const { data, error } = invocation;

  if (error) {
    // Supabase JS wraps the HTTP response error — extract what we can
    let status = 0;
    let message = error.message || 'Unknown error';
    let body: unknown = null;

    // FunctionsHttpError.context is normally a Response object. Read a clone
    // of its body so the original SDK response remains untouched. Previously we
    // inspected Response.body (a ReadableStream), which hid the actual server
    // validation message and left users with only "HTTP 400".
    const ctx = (error as unknown as Record<string, unknown>).context;
    if (ctx && typeof ctx === 'object') {
      if (typeof Response !== 'undefined' && ctx instanceof Response) {
        status = ctx.status;
        try {
          const raw = await ctx.clone().text();
          if (raw) {
            try { body = JSON.parse(raw); } catch { body = raw.slice(0, 2000); }
          }
        } catch { /* keep the SDK message if the response body cannot be read */ }
      } else {
        const c = ctx as Record<string, unknown>;
        if (typeof c.status === 'number') status = c.status;
        if (c.body && typeof c.body === 'string') {
          try { body = JSON.parse(c.body); } catch { body = c.body.slice(0, 2000); }
        } else if (c.body && typeof c.body === 'object') {
          body = c.body;
        }
      }
      if (body && typeof body === 'object') {
        const b = body as Record<string, unknown>;
        // Show only the backend's structured error message; never credentials.
        const extracted = (b.message || b.error || b.detail || b.msg) as string;
        if (typeof extracted === 'string' && extracted.trim()) message = extracted;
      } else if (typeof body === 'string' && body.trim()) {
        message = body;
      }
    }

    // Also try the newer FunctionsFetchError / FunctionsRelayError
    if (!status && (error as unknown as Record<string, unknown>).status) {
      status = (error as unknown as Record<string, unknown>).status as number;
    }

    console.error(`[SWISH] Edge Function "${fn}" failed`, { status, message, body });

    return {
      data: null,
      error: new EdgeFunctionError(fn, status, message, body),
    };
  }

  return { data: data as T, error: null };
}

// ---------------------------------------------------------------------------
// Storage URL helper — no credential leakage
// ---------------------------------------------------------------------------

export function getStorageUrl(path: string, bucket = 'images'): string {
  return `${BACKEND_URL}/storage/v1/object/public/${bucket}/${path}`;
}
