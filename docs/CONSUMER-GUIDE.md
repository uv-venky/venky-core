# Using venky-core as a Package

This guide explains how to install **venky-core** in another Next.js repository (for example `C:\WORK1\repo1`) and what capabilities the package provides.

**Reference consumer:** `repo1` — a thin Next.js app that depends on `venky-core` and mounts its admin UI, APIs, and bootstrap.

**Install styles supported:**

| Method | Example |
|--------|---------|
| GitHub git dependency | `"venky-core": "github:uv-venky/venky-core#v1.0.4"` |
| GitHub Packages (npm) | `"venky-core": "1.0.4"` with `@uv-venky` registry |

Use **pnpm 11** and **Node.js >= 24.13.0**. Align **Next** and **React** with venky-core peers (currently Next `16.4.6`, React `19.3.1`).

---

## Table of contents

1. [What venky-core provides](#1-what-venky-core-provides)
2. [Package entry points](#2-package-entry-points)
3. [Architecture (core vs consumer)](#3-architecture-core-vs-consumer)
4. [Install in a consumer repo](#4-install-in-a-consumer-repo)
5. [Wire the consumer app](#5-wire-the-consumer-app)
6. [Use core features in your pages](#6-use-core-features-in-your-pages)
7. [Extend core (app-specific code)](#7-extend-core-app-specific-code)
8. [Database & migrations](#8-database--migrations)
9. [First run checklist](#9-first-run-checklist)
10. [Upgrading](#10-upgrading)
11. [Troubleshooting](#11-troubleshooting)
12. [Out of scope](#12-out-of-scope)

---

## 1. What venky-core provides

venky-core is a shared **admin + data platform** library for Venky Next.js apps. Consumers do not reimplement auth, users/roles, DataSources, or admin monitoring — they mount core pages and extend with app-specific teams, DataSources, and actions.

### Auth & session

- Credentials login, password reset / force-change flows
- Session tracking, role checks, secure-route proxy
- UI: `LoginPageContent`, `ResetPasswordPage`, `ForcePasswordChangePage`, `UserProfilePage`, `SecureHomePage`, `NoAccessPage`
- Login uses **`user_name`** (not email). Default seeded admin: username `admin` (email from `config.init.admin`)

### Admin portal (mount as pages)

**Config**

| Page | Import from `venky-core/ui` |
|------|----------------------------|
| Users | `UsersPage` |
| Roles | `RolesPage` |
| Lookups | `LookupsPageContent` |
| Apps | `AppsPageContent` |
| Themes | theme settings pages |
| Code generator | `CodeGenPage` |

**Monitoring**

| Page | Purpose |
|------|---------|
| Activity / User activity | User event streams |
| Audit | Audit dashboard |
| SQL browser | Ad-hoc SQL + schema explorer |
| Jobs | Scheduler dashboard |
| Health / Cache / Sessions | Ops dashboards |
| Email requests / DB logs / API playground | Ops tooling |

Sidebar menu definitions ship as `adminModules` from `venky-core/server/sidebar`.

### DataSources

- Query/post engine: `queryDataSource`, `postDataSource`, access checks
- Built-in core DataSources: Users, Roles, Audit, Lookups, Apps, Sessions, Activity, Logs, EmailRequests, SavedSearch, …
- Consumer merges app DataSources via `ServerConfig.dataSources`
- APIs: `/api/ds`, `/api/ds/list`, `/api/ds-json-schema`, `/api/attributes`, `/api/export-ds`

### Data UI

- **SmartSearch** — filter bar, operators, saved searches
- **DataTable** — sorting, pagination, column prefs, sticky columns
- **Pivot** — aggregations and settings
- Page templates: `PageShell`, `PageLayoutTemplate`, edit popup/sheet, field inputs
- Prefer `venky-core/ui` in Next apps; use `venky-core/data-ui` for framework-agnostic imports

### Server runtime

- `initVenkyApp()` bootstrap (`venky-core/server/boot`)
- Postgres pool, transactions, advisory locks, cache, rate limits, TTL store
- Email queue + SMTP (YAML config)
- Jobs scheduler with built-in maintenance jobs (log cleanup, send emails, archive sessions, …)
- SSE publish/subscribe (`publishSSE`, channel authorizers)
- Lazy API route handlers (`venky-core/server/routes`)
- Activity logging, secure headers, logger (`venky-core/server/logger`)

### Client utilities

- Store/query layer (`venky-core/client`): `useStore`, `useQuery`, mutations, filters
- Hooks (`venky-core/hooks`): URL state, SSE, page title, debounce
- Theming: `AppThemeProvider`, `AppProvider`, sidebar icons / `MiniLogo` (Venky **V** mark)

### CLI / codegen

- Migrations: `venky-core/cli` → `runMigrations`, `ensureMigrationsTable`
- Action param schemas: `venky-codegen-action-params` bin / `venky-core/codegen`

### Database schema

Postgres schema **`core`** (search path `VENKY_PG_SEARCH_PATH=core,public`). Tables use the `uv_*` prefix (users, roles, sessions, audit, jobs, email requests, …).

---

## 2. Package entry points

Import only from published exports (never deep-import `venky-core/src/...`):

| Import | Use for |
|--------|---------|
| `venky-core/ui` | Pages, tables, SmartSearch, login, providers |
| `venky-core/ui/pivot` | Pivot-only |
| `venky-core/ui/smart-search` | SmartSearch-only |
| `venky-core/data-ui` | Framework-agnostic data UI |
| `venky-core/data-ui/client` | Browser-safe data-ui subset |
| `venky-core/client` | Client store / query |
| `venky-core/hooks` | Shared React hooks |
| `venky-core/server` | DB, proxy, actions, SSE, jobs |
| `venky-core/server/boot` | `initVenkyApp` |
| `venky-core/server/routes` | Prebuilt API route handlers |
| `venky-core/server/sidebar` | `adminModules` |
| `venky-core/server/logger` | Pino logger |
| `venky-core/server/actions` | Login/password server actions |
| `venky-core/auth` | Auth helpers (server) |
| `venky-core/auth/types` | Client-safe auth types |
| `venky-core/ds` | DataSource helpers + `coreDataSources` |
| `venky-core/types` | `ServerConfig`, `JobEntry` |
| `venky-core/common` | Shared types/utils |
| `venky-core/cli` | Migration runners |
| `venky-core/codegen` | Action param codegen |
| `venky-core/components/ui/*` | shadcn-style primitives |
| `venky-core/components/elements/*` | Rich text editor, etc. |

Server-only entry points ship **browser stubs** so accidental client imports fail safely.

---

## 3. Architecture (core vs consumer)

```
┌─────────────────────────────────────────────────────────┐
│  Consumer app (repo1, metro-one-*, …)                   │
│  - package.json → depends on venky-core                 │
│  - config/*.yml, .env                                   │
│  - src/proxy.ts, instrumentation.ts                     │
│  - src/app/api/*  (thin re-exports of core routes)      │
│  - src/app/(secure)/admin/*  (mounts core page comps)   │
│  - src/lib/server/init  (ServerConfig + initVenkyApp)   │
│  - src/lib/server/ds, actions  (app extensions)         │
│  - migrations/  (copied from core + app SQL)            │
└──────────────────────────┬──────────────────────────────┘
                           │ imports
┌──────────────────────────▼──────────────────────────────┐
│  venky-core package (node_modules/venky-core)           │
│  - dist/venky-exports/*  (compiled public API)          │
│  - migrations/*.sql                                     │
│  - admin UI, DS engine, auth, jobs, SSE                 │
└─────────────────────────────────────────────────────────┘
```

**Rule of thumb:** core owns reusable platform behavior; the consumer owns branding, teams/nav, app DataSources, custom actions/jobs, and which admin routes are mounted.

---

## 4. Install in a consumer repo

### 4.1 Dependencies

```json
{
  "name": "my-app",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@11.5.3",
  "engines": { "node": ">=24.13.0" },
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "postinstall": "node scripts/post-install.js",
    "migrate": "tsx scripts/migrate run"
  },
  "dependencies": {
    "venky-core": "github:uv-venky/venky-core#v1.0.4",
    "class-variance-authority": "0.7.1",
    "clsx": "2.1.1",
    "dotenv": "17.4.2",
    "framer-motion": "12.40.0",
    "jotai": "2.20.0",
    "lucide-react": "1.16.0",
    "motion": "12.40.0",
    "next": "16.4.6",
    "pg": "8.21.0",
    "pino": "10.3.1",
    "pino-pretty": "13.1.3",
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "recharts": "2.15.4",
    "swr": "2.4.1",
    "tailwind-merge": "3.6.0",
    "tailwindcss-animate": "1.0.7",
    "valtio": "2.3.2",
    "zod": "4.4.3"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "4.3.0",
    "tailwind-scrollbar": "4.0.2",
    "tailwindcss": "4.3.0",
    "tsx": "4.22.3",
    "typescript": "6.0.3"
  },
  "overrides": {
    "venky-core>next": "$next",
    "venky-core>react": "$react",
    "venky-core>react-dom": "$react-dom"
  }
}
```

Pin Next/React with `overrides` so the app and venky-core share one copy.

### 4.2 pnpm allowBuilds

`pnpm-workspace.yaml`:

```yaml
allowBuilds:
  esbuild: true
  sharp: true
  venky-core: true
```

Approve any new `venky-core@https://codeload.github.com/...` entries pnpm adds after a tag bump.

### 4.3 Post-install

Copy `scripts/post-install.js` from **repo1**. It:

1. Ensures `node_modules/venky-core/dist/` exists (restore from pnpm cache or build)
2. Copies new SQL files from `node_modules/venky-core/migrations/` into `./migrations/`

Prefer **v0.4.4+** tags that ship a pre-built `dist/`.

### 4.4 TypeScript paths

Map exports to compiled output (example):

```json
{
  "compilerOptions": {
    "paths": {
      "venky-core/ui": ["./node_modules/venky-core/dist/venky-exports/core/ui/index"],
      "venky-core/ui/*": ["./node_modules/venky-core/dist/venky-exports/core/ui/*/index"],
      "venky-core/client": ["./node_modules/venky-core/dist/venky-exports/core/client/index"],
      "venky-core/server": ["./node_modules/venky-core/dist/venky-exports/core/server/index"],
      "venky-core/server/*": ["./node_modules/venky-core/dist/venky-exports/core/server/*/index"],
      "venky-core/common": ["./node_modules/venky-core/dist/venky-exports/core/common/index"],
      "venky-core/types": ["./node_modules/venky-core/dist/venky-exports/core/types/index"],
      "venky-core/ds": ["./node_modules/venky-core/dist/venky-exports/core/ds/index"],
      "venky-core/auth": ["./node_modules/venky-core/dist/venky-exports/core/auth/index"],
      "venky-core/cli": ["./node_modules/venky-core/dist/venky-exports/core/cli/index"],
      "venky-core/data-ui": ["./node_modules/venky-core/dist/venky-exports/core/data-ui/index"],
      "@/components/ui/*": ["./node_modules/venky-core/dist/components/ui/*"],
      "@/components/elements/*": ["./node_modules/venky-core/dist/components/elements/*"],
      "@/*": ["./src/*"]
    }
  }
}
```

### 4.5 Next.js

```ts
const nextConfig = {
  transpilePackages: ['venky-core'],
  outputFileTracingRoot: repoRoot,
  turbopack: { root: repoRoot },
};
```

### 4.6 Tailwind v4

In `globals.css`, scan both app and core sources:

```css
@import 'tailwindcss';
@plugin 'tailwindcss-animate';
@plugin 'tailwind-scrollbar';

@source "../../node_modules/venky-core/src/**/*.{ts,tsx}";
@source "../../src/**/*.{ts,tsx}";
```

### 4.7 Environment

| Variable | Required | Notes |
|----------|----------|-------|
| `DATABASE_URL` | Yes | Postgres connection string |
| `AUTH_SECRET` | Yes | Session signing secret |
| `VENKY_PG_SEARCH_PATH` | Yes | `core,public` |
| `AUTH_TRUST_HOST` | Recommended | `true` in local/proxy setups |
| `SKIP_MIGRATIONS` | No | Skip auto-migrate on boot |
| `VENKY_IGNORE_MIGRATION_CHECKSUM_MISMATCH` | Dev only | Never in production |

### 4.8 App YAML (`config/default.yml`)

```yaml
appId: 'my-app'
orgName: 'My App'
init:
  admin:
    email: 'admin@myapp.local'
    password: 'change-me-on-first-login!'
features:
  workflow: false
  complianceExport: false
  naturalLanguageSearch: false
```

On first migrate/boot, core creates user **`admin`** from `init.admin` if missing. Sign in with username `admin`, not the email.

---

## 5. Wire the consumer app

### 5.1 Server init

```ts
// src/lib/server/init/init.ts
import { initVenkyApp } from 'venky-core/server/boot';

export async function init() {
  await initVenkyApp({
    loadServerConfig: () => import('./server-config'),
    appDsDefsResolve: require.resolve('../ds/defs'),
    serverConfigResolve: require.resolve('./server-config'),
  });
}
```

`ServerConfig` (`venky-core/types`) must provide at least:

- `teams` — sidebar / portal structure (often wrap `adminModules`)
- `validateAccess` / `validateProfileUpdate`
- `dataSources` — app DS map (can be `{}`)
- `jobs` — extra jobs (can be `[]`; core jobs still run)
- `relayStateProcessors`
- `actionRegistry` — merge `coreActions` from `venky-core/server`

Call `await init()` from the root layout (Node.js runtime, `force-dynamic`).

### 5.2 Proxy (Next.js 16)

```ts
// src/proxy.ts
import type { NextRequest } from 'next/server';
import { init } from './lib/server/init/init';
import logger from 'venky-core/server/logger';

let proxyCoreImpl: ((req: NextRequest) => Promise<Response>) | null = null;

export default async function proxy(req: NextRequest) {
  if (!proxyCoreImpl) {
    await init();
    const { proxyCore } = await import('venky-core/server');
    proxyCoreImpl = proxyCore as typeof proxyCoreImpl;
  }
  return proxyCoreImpl!(req);
}
```

Handles auth redirects and secure-route gating.

### 5.3 Instrumentation

```ts
// src/instrumentation.ts
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { installCoreOomRecorder } = await import('venky-core/server/boot/oom-recorder');
    await installCoreOomRecorder();
    const { registerCoreInstrumentation } = await import('venky-core/server/boot/instrumentation');
    await registerCoreInstrumentation();
  }
}
```

### 5.4 API routes

Thin wrappers around `venky-core/server/routes`:

```ts
// src/app/api/ds/route.ts
import { dsRoute } from 'venky-core/server/routes';
export const { GET, POST } = dsRoute; // use handlers exported by the lazy namespace
export const runtime = 'nodejs';
```

Common routes to mount:

| Path | Export |
|------|--------|
| `/api/ping` | `pingRoute` |
| `/api/health` | `healthRoute` |
| `/api/ds` | `dsRoute` |
| `/api/ds/list` | `dsListRoute` |
| `/api/ds-json-schema` | `dsJsonSchemaRoute` |
| `/api/activity` | `activityRoute` |
| `/api/log` | `logRoute` |
| `/api/attributes` | `attributesRoute` |
| `/api/sse/stream` | `sseStreamRoute` |
| `/api/sql/*` | `sqlRunRoute`, `sqlSchemasRoute`, … |

Also implement consumer `/api/session` and `/api/action` over your merged `actionRegistry` (see repo1).

### 5.5 Theme & app shell

```tsx
// root layout
import { AppThemeProvider } from 'venky-core/ui';

// secure layout
import { AppProvider } from 'venky-core/ui';
```

Optional: pass `customMiniLogo` to replace the default Venky V mark.

---

## 6. Use core features in your pages

### Mount an admin page

```tsx
'use client';
import { UsersPage } from 'venky-core/ui';

export default function Page() {
  return <UsersPage />;
}
```

Mount under routes that match `adminModules` paths (for example `/admin/config/users`).

### Login page

```tsx
import { LoginPageContent } from 'venky-core/ui';

export default function LoginPage() {
  return <LoginPageContent />;
}
```

Customize logo, background (`backgroundImageUrl`), tabs, and legal notice via props.

### Sidebar teams

```ts
import { adminModules } from 'venky-core/server/sidebar';
import type { ServerTeam } from 'venky-core/ui';

export const teams: ServerTeam[] = [
  {
    name: 'Administration',
    logo: 'MiniLogo',
    teamPath: '/admin',
    modules: adminModules,
    oneLevelNav: [],
  },
];
```

Add your own product teams alongside Administration.

---

## 7. Extend core (app-specific code)

### Custom DataSources

Define DS in `src/lib/server/ds/defs` and pass them in `ServerConfig.dataSources`. They merge with core DataSources.

List page, `useStoreHooks`, actions/`useQuery`/`WithActionData`, sidebar teams, and DataSource hooks: see [DATASOURCE-HOOKS.md](./DATASOURCE-HOOKS.md) and [venky-core-datasource-hooks.docx](./venky-core-datasource-hooks.docx).

### Custom actions

```ts
import { coreActions } from 'venky-core/server';

export const ACTIONS = {
  ...coreActions.ACTIONS,
  // myAction: async (client, session, ...) => { ... }
};
```

### Custom jobs

```ts
jobs: [
  { name: 'myNightlyJob', schedule: '0 3 * * *', handler: myHandler },
],
```

### Branding

- `AppProvider` / `LoginPageContent` props for name, logo, login background
- Tailwind theme tokens in consumer CSS
- `config/default.yml` → `orgName`, email subjects

---

## 8. Database & migrations

```bash
pnpm migrate          # apply pending SQL in ./migrations
pnpm migrate add foo  # create migrations/YYYYMMDD_foo.sql
```

Use `scripts/migrate.ts` from repo1 (`venky-core/cli`). Migrations also run on server boot unless `SKIP_MIGRATIONS=true`.

SQL browser schema explorer lists only schemas from `VENKY_PG_SEARCH_PATH` (default `core`, then `public`).

---

## 9. First run checklist

```bash
cp .env.example .env   # set DATABASE_URL, AUTH_SECRET, VENKY_PG_SEARCH_PATH
pnpm install           # postinstall builds/restores dist + copies migrations
pnpm migrate
pnpm dev
```

1. Open http://localhost:3000 → redirect to `/login`
2. Sign in as **`admin`** / password from `config.init.admin`
3. Open Administration → Users / Roles / monitoring pages

---

## 10. Upgrading

1. Bump the pin in the consumer `package.json` (example: `#v1.0.3` → `#v1.0.4`)
2. `pnpm install` (approve new `allowBuilds` entry if prompted)
3. If upgrading across the migration file renames (no more `wv_` in filenames), update tracked names in Postgres **before** migrate (or after deleting old rows and accepting a re-run on empty DBs only):

```sql
UPDATE core.uv_migrations SET name = 'user_activity' WHERE version = 20250524 AND name = 'wv_user_activity';
UPDATE core.uv_migrations SET name = 'add_event_id_to_user_activity' WHERE version = 20250525 AND name = 'add_event_id_to_wv_user_activity';
UPDATE core.uv_migrations SET name = 'logs' WHERE version = 20250525 AND name = 'wv_logs';
UPDATE core.uv_migrations SET name = 'email_requests' WHERE version = 20250527 AND name = 'wv_email_requests';
UPDATE core.uv_migrations SET name = 'roles' WHERE version = 20250606 AND name = 'wv_roles';
```

4. `pnpm migrate`
5. Smoke-test login, admin pages, `/api/ds`, `/api/health`

---

## 11. Troubleshooting

| Symptom | Fix |
|---------|-----|
| `Invalid username and/or password` with email | Login is by **`user_name`**. Use `admin`, not `admin@…` |
| `column "…" does not exist` | Run `pnpm migrate` |
| `venky-core dist is missing` | Use tag **v0.4.4+**, or restore dist via postinstall / avoid wiping pnpm cache |
| `ERR_PNPM_IGNORED_BUILDS` | Add venky-core to `allowBuilds` |
| Tailwind classes missing on core UI | Add `@source` for `node_modules/venky-core/src` |
| Turbopack workspace root errors | Set `turbopack.root` / `outputFileTracingRoot` to the **app** root |
| Checksum mismatch on migrate | Dev only: `VENKY_IGNORE_MIGRATION_CHECKSUM_MISMATCH=true` |

---

## 12. Out of scope

This package intentionally does **not** include:

- Chat / AI agents
- Workflows / command center
- KB video
- SSO / Google auth / mobile auth

Stub fields may still exist on `ServerConfig` for older consumers; they are unused in venky-core.

---

## Quick reference — repo1 layout

```
repo1/
├── config/default.yml
├── migrations/                 # core + app SQL
├── scripts/post-install.js
├── scripts/migrate.ts
├── src/
│   ├── proxy.ts
│   ├── instrumentation.ts
│   ├── app/
│   │   ├── login/page.tsx      # LoginPageContent
│   │   ├── api/*/route.ts      # venky-core/server/routes
│   │   └── (secure)/admin/**   # UsersPage, RolesPage, …
│   ├── lib/server/init/        # initVenkyApp + ServerConfig
│   └── components/sidebar/     # teams wrapping adminModules
├── pnpm-workspace.yaml
└── package.json                # venky-core#v1.0.4
```

Copy that shape when creating a new consumer. For step-by-step file snippets also see [CONSUMER.md](../CONSUMER.md) in the repo root.

**Word documents:**

- [venky-core-v1.0.1-consumer-guide.docx](./venky-core-v1.0.1-consumer-guide.docx) (content still valid; pin `v1.0.4`)
- [venky-core-datasource-hooks.docx](./venky-core-datasource-hooks.docx) — PageLayout + table/search + useStoreHooks + actions/useQuery/WithActionData + sidebar + DS hooks
