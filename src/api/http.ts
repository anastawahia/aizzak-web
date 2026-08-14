// Typed HTTP core for the generated front/back contract (Phase 4).
//
// A thin, fully-typed wrapper over a single axios instance. Request paths,
// path/query params, request bodies and response shapes are all inferred from
// `paths` in the generated `schema.d.ts` (produced by `npm run gen:api` from the
// backend's openapi.json). If the backend renames/removes an endpoint, drops a
// field, or changes a param, the corresponding call in `src/api/index.ts` stops
// type-checking and `npm run typecheck` (run as part of `npm run build`) fails —
// no more silent drift between front and back.
import axios, { type AxiosRequestConfig } from 'axios';
import { auth } from '../firebase';
import type { paths } from './schema';

// Empty means same-origin. In development Vite proxies /api to the AIZZAK
// nginx edge; production serves the web app and API behind that same edge.
export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL ?? '';

// One shared axios instance for the whole app.
export const http = axios.create({ baseURL: API_BASE_URL });

// ── Auth interceptor ─────────────────────────────────────────────────
// Attach the signed-in user's Firebase ID token as `Authorization: Bearer <token>`
// on EVERY request. The backend (Phase 0) derives identity from this token only —
// it no longer trusts uid/admin_uid passed as params. getIdToken() returns a
// cached token and refreshes it automatically when near expiry.
http.interceptors.request.use(async (config) => {
  const user = auth.currentUser;
  if (user) {
    try {
      const token = await user.getIdToken();
      config.headers.Authorization = `Bearer ${token}`;
    } catch {
      // If the token can't be fetched, let the request proceed unauthenticated
      // (the backend will answer 401) rather than throwing here.
    }
  }
  return config;
});

// ── RFC 9457 error normalization ─────────────────────────────────────
// AIZZAK returns `application/problem+json`: `code` is stable for branching,
// `detail` is always a string, and field-level validation context is in
// `errors[]`. Components still render `response.data.detail`, so that property
// is normalized here once rather than in every individual catch block.
type ProblemError = { field?: unknown; message?: unknown };
type Problem = {
  code?: unknown;
  detail?: unknown;
  title?: unknown;
  errors?: unknown;
  correlation_id?: unknown;
};

let accountDisabledHandler: (() => void) | undefined;

export function setAccountDisabledHandler(handler: (() => void) | undefined): void {
  accountDisabledHandler = handler;
}

export function detailToMessage(problem: unknown): string {
  if (!problem || typeof problem !== 'object') return 'Request failed.';
  const { detail, title, errors } = problem as Problem;

  if (Array.isArray(errors)) {
    const first = errors[0] as ProblemError | undefined;
    if (first && typeof first.message === 'string') {
      return typeof first.field === 'string' && first.field
        ? `${first.field}: ${first.message}`
        : first.message;
    }
  }
  if (typeof detail === 'string') return detail;
  if (typeof title === 'string') return title;
  return 'Request failed.';
}

http.interceptors.response.use(undefined, (error) => {
  const data = error?.response?.data;
  if (data && typeof data === 'object') {
    const problem = data as Problem;
    if (typeof problem.correlation_id === 'string') {
      console.error('[API] problem response', {
        code: problem.code,
        correlation_id: problem.correlation_id,
      });
    }
    if (error?.response?.status === 403
      && problem.code === 'authz.forbidden'
      && problem.detail === 'account is disabled') {
      accountDisabledHandler?.();
    }
    data.detail = detailToMessage(problem);
  }
  return Promise.reject(error);
});

// ── Schema-derived helper types ──────────────────────────────────────
type HttpMethod = 'get' | 'put' | 'post' | 'delete' | 'patch';

// JSON success body for an operation (200 preferred, then 201, then 202).
// 202 is the shape a route uses when it hands back a job rather than a
// finished resource (`POST /knowledge/reindex`, `POST /media/jobs`); without
// this branch the body degraded to `unknown` and every caller had to cast,
// which is exactly the drift this wrapper exists to prevent.
type SuccessResponse<O> = O extends { responses: infer R }
  ? R extends { 200: { content: { 'application/json': infer T } } }
    ? T
    : R extends { 201: { content: { 'application/json': infer T } } }
      ? T
      : R extends { 202: { content: { 'application/json': infer T } } }
        ? T
        : unknown
  : unknown;

// Each "part" below is REQUIRED in the options object only when the endpoint
// actually requires it (openapi-typescript emits `path:`/`query:`/`requestBody:`
// for required and `path?:`/`query?:`/`requestBody?:` for optional/absent). This is
// what makes `request(...)` reject a call that omits a required path param or body
// at compile time, instead of failing with a 404/422 at runtime.
type PathPart<O> = O extends { parameters: { path: infer P } }
  ? { path: P }
  : { path?: never };

type QueryPart<O> = O extends { parameters: { query: infer Q } }
  ? { query: Q } // required query params (e.g. ?model_name=)
  : O extends { parameters: { query?: infer Q } }
    ? [Q] extends [never]
      ? { query?: never }
      : { query?: Q }
    : { query?: never };

// JSON body (required vs optional) or a multipart upload (FormData).
type BodyPart<O> = O extends {
  requestBody: { content: { 'application/json': infer J } };
}
  ? { body: J }
  : O extends { requestBody: { content: { 'multipart/form-data': unknown } } }
    ? { body: FormData }
    : O extends { requestBody?: { content: { 'application/json': infer J } } }
      ? { body?: J }
      : { body?: never };

type RequestOptions<O> = PathPart<O> &
  QueryPart<O> &
  BodyPart<O> & { config?: AxiosRequestConfig };

// "Are all keys of T optional?" — drives whether the options arg may be omitted.
type AllOptional<T> = Record<string, never> extends T ? true : false;

function buildUrl(template: string, pathParams?: Record<string, unknown>): string {
  if (!pathParams) return template;
  return template.replace(/\{([^}]+)\}/g, (_, key: string) =>
    encodeURIComponent(String(pathParams[key])),
  );
}

/**
 * Issue a typed request against a known endpoint.
 *
 * `path` must be a literal key of the OpenAPI `paths` map and `method` a method
 * that endpoint actually defines — both are checked at compile time, so a typo
 * or a removed route is a type error, not a 404 at runtime. The options argument
 * is required exactly when the endpoint needs a path param / body, and optional
 * otherwise (e.g. a no-arg GET).
 */
export async function request<
  P extends keyof paths,
  M extends Extract<keyof paths[P], HttpMethod>,
>(
  path: P,
  method: M,
  ...init: AllOptional<RequestOptions<paths[P][M]>> extends true
    ? [options?: RequestOptions<paths[P][M]>]
    : [options: RequestOptions<paths[P][M]>]
): Promise<SuccessResponse<paths[P][M]>> {
  // Index via a widened array type so TS doesn't try to resolve the (huge,
  // per-endpoint) conditional-tuple union when reading the options argument.
  const opts = ((init as ReadonlyArray<unknown>)[0] ?? {}) as {
    path?: Record<string, unknown>;
    query?: Record<string, unknown>;
    body?: unknown;
    config?: AxiosRequestConfig;
  };
  const res = await http.request({
    url: buildUrl(path as string, opts.path),
    method,
    params: opts.query,
    data: opts.body,
    ...opts.config,
  });
  return res.data as SuccessResponse<paths[P][M]>;
}

export default API_BASE_URL;
