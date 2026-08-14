# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

## Typed backend API layer (`src/api/`)

All backend calls go through one typed layer — never call `axios` directly from a component.

- `openapi.json` — the backend's OpenAPI schema (exported from the backend via
  `scripts/dump_openapi.py`). **This is the contract** and is committed.
- `src/api/schema.d.ts` — generated from `openapi.json` and **git-ignored**; recreated by
  `npm run gen:api` (also runs on `postinstall` and at the start of `build`).
- `src/api/http.ts` — the single axios instance, the Firebase `Authorization: Bearer` interceptor,
  and a typed `request<Path,Method>()` helper keyed off the schema's `paths`. A **required** path
  param or body is a compile error if you omit it.
- `src/api/index.ts` — one typed function per endpoint (`listAgents`, `sendAgentMessage`, …). Import these.
- `src/api/models.ts` — named aliases for the backend models (`Agent`, `User`, …).

`npm run build` = `gen:api` → `tsc --noEmit` (typechecks `src/api/**` only) → `vite build`, so a
backend contract change the API layer doesn't follow **fails the build** instead of drifting silently.
When the backend changes an endpoint, refresh `openapi.json` (re-run the backend's
`scripts/dump_openapi.py`) and rebuild.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
