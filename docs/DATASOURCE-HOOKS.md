# List Page Layout, Table + Search, and DataSource Hooks

How to build a consumer list page with **PageShell** / **PageLayoutTemplate**, table columns, SmartSearch columns, **`useStoreHooks`**, **actions / `useQuery` / `WithActionData`**, **sidebar teams**, and server **DataSource** lifecycle hooks.

**Package:** venky-core  
**Imports:** UI from `venky-core/ui` · store/query from `venky-core/client` · types/helpers from `venky-core/common` / `venky-core/ds` · `Session` from `venky-core/auth` · `PgPoolClient` / `coreActions` from `venky-core/server` · `adminModules` from `venky-core/server/sidebar`

**Word document:** [venky-core-datasource-hooks.docx](./venky-core-datasource-hooks.docx)

---

## 1. All files (list page)

```
src/app/(secure)/module/entities/
├── page.tsx                          # Entry — PageShell
├── page-content.tsx                  # PageLayoutTemplate (table + search)
├── hooks/
│   ├── use-store.ts                  # useStore config
│   ├── use-table-columns.tsx         # DataTable columns
│   └── use-smart-search-columns.ts   # SmartSearch columns
└── components/
    └── edit-form.tsx                 # Add/Edit form (useCurrentRowSync)

src/lib/server/ds/defs/module/
└── EntityDS.ts                       # DataSource + lifecycle hooks

src/lib/server/actions/
└── index.ts                          # ACTIONS + ACTION_ACCESS_ROLES (spread coreActions)

src/lib/core/client/
└── useQuery.ts                       # Typed wrappers over useQueryBase (optional)

src/components/
├── WithActionData.tsx                # Render-prop wrapper around useQuery (optional)
└── sidebar/
    ├── moduleIndex.ts                # teams wrapping adminModules + app modules
    └── actions.ts                    # useSidebarActions / isSidebarItemActive
```

| File | Role |
|------|------|
| `page.tsx` | `PageShell` + dynamic `page-content` |
| `page-content.tsx` | `PageLayoutTemplate` wires store, search, table, edit form |
| `hooks/use-store.ts` | Shared store identity (`datasourceId` / `page` / `alias`) |
| `hooks/use-table-columns.tsx` | Column defs (`HeaderCell` / `TableCell`) |
| `hooks/use-smart-search-columns.ts` | Filterable search fields |
| `components/edit-form.tsx` | Form fields bound to current row |
| `EntityDS.ts` | Server DS + `preQuery` / `beforeInsert` / … |
| `lib/server/actions/index.ts` | Register server actions for `useQuery` / `WithActionData` |
| `lib/core/client/useQuery.ts` | Consumer typed `useQuery` / `useMutation` |
| `components/WithActionData.tsx` | Loading/error/success render-prop for one action |
| `components/sidebar/moduleIndex.ts` | Sidebar `teams` + `adminModules` |
| `components/sidebar/actions.ts` | Sidebar click actions |

---

## 2. `page.tsx` — PageShell

`PageShell` already includes `ErrorBoundary` and `Suspense`. Do not wrap again.

```typescript
'use client';

import { PageShell } from 'venky-core/ui';
import dynamic from 'next/dynamic';

const PageContent = dynamic(() => import('./page-content'), { ssr: false });

export default function EntitiesPage() {
  return (
    <PageShell title="Entities" noPadding>
      <PageContent />
    </PageShell>
  );
}
```

---

## 3. `page-content.tsx` — PageLayoutTemplate (table + search)

```typescript
'use client';

import { Icon } from 'lucide-react';
import { PageLayoutTemplate } from 'venky-core/ui';
import type { Entity } from '@/lib/common/ds/types/module/Entity';
import useTableColumns from './hooks/use-table-columns';
import useSmartSearchColumns from './hooks/use-smart-search-columns';
import { useEntityStore } from './hooks/use-store';
import EditForm from './components/edit-form';

export default function PageContent() {
  const store = useEntityStore();
  const tableColumns = useTableColumns(store);
  const smartSearchColumns = useSmartSearchColumns();

  return (
    <PageLayoutTemplate
      title="Entities"
      subTitle="Manage your entities"
      icon={<Icon className="size-12 text-muted-foreground" />}
      store={store}
      smartSearchColumns={smartSearchColumns}
      tableColumns={tableColumns}
      pageId="entity-page"
      itemId="entity-id"
      editForm={<EditForm store={store} />}
      getDefaultRow={() => ({ status: 'draft' })}
      addNewButtonText="Add Entity"
    />
  );
}
```

**Key props**

| Prop | Purpose |
|------|---------|
| `store` | From `useStore` / `use-store.ts` |
| `smartSearchColumns` | SmartSearch field defs |
| `tableColumns` | DataTable column defs |
| `editForm` | Sheet/popup form for add/edit |
| `getDefaultRow` | Defaults when adding a row |
| `pageId` / `itemId` | Page prefs / identity |

---

## 4. Hooks — all files

### `hooks/use-store.ts`

```typescript
'use client';

import { useStore } from 'venky-core/client';
import type { Entity } from '@/lib/common/ds/types/module/Entity';

export function useEntityStore() {
  return useStore<Entity>({
    datasourceId: 'Entity',
    page: 'entity-page',
    alias: 'entity-list',
    limit: 20,
    includeCount: true, // required for pagination
    autoQuery: true,
    sort: { createdAt: -1 },
  });
}
```

Stores are keyed by `${alias}-${datasourceId}-${page}` — same key ⇒ same instance.

### `hooks/use-table-columns.tsx`

**Critical:** `row.original` only has the row `id`. Use `TableCell` or `useRowValue` for field values.

```typescript
'use client';

import type { Store } from 'venky-core/common';
import type { Entity } from '@/lib/common/ds/types/module/Entity';
import type { AccessorKeyColumnDef } from '@tanstack/react-table';
import { HeaderCell, TableCell, Badge } from 'venky-core/ui';
import { useRowValue } from 'venky-core/ui';
import { useMemo } from 'react';

function StatusCell({ store, rowId }: { store: Store<Entity>; rowId: string }) {
  const status = useRowValue(store, rowId, 'status');
  if (status == null) {
    return <span className="text-muted-foreground text-xs">-</span>;
  }
  return (
    <Badge variant={status === 'active' ? 'default' : 'secondary'}>{status}</Badge>
  );
}

export default function useTableColumns(store: Store<Entity>): AccessorKeyColumnDef<Entity>[] {
  return useMemo(
    () => [
      {
        accessorKey: 'name',
        meta: { label: 'Name' },
        size: 200,
        header: (props) => (
          <HeaderCell {...props} type="Text" store={store} accessorKey="name" title="Name" />
        ),
        cell: (props) => <TableCell type="Text" attributeCode="name" {...props} />,
      },
      {
        accessorKey: 'status',
        meta: { label: 'Status' },
        size: 100,
        header: (props) => (
          <HeaderCell {...props} type="Text" store={store} accessorKey="status" title="Status" />
        ),
        cell: ({ row }) => <StatusCell store={store} rowId={row.id} />,
      },
      {
        accessorKey: 'createdAt',
        meta: { label: 'Created' },
        header: (props) => (
          <HeaderCell {...props} type="Date" store={store} accessorKey="createdAt" title="Created" />
        ),
        cell: (props) => <TableCell type="Date" attributeCode="createdAt" {...props} />,
      },
    ],
    [store],
  );
}
```

### `hooks/use-smart-search-columns.ts`

```typescript
'use client';

import type { SmartSearchColumn } from 'venky-core/common';
import { useSession } from 'venky-core/client';
import { useMemo } from 'react';

export default function useSmartSearchColumns(): SmartSearchColumn[] {
  const { user } = useSession();
  const isAdmin = user?.roles?.includes('admin');

  return useMemo(
    () => [
      { id: 'name', label: 'Name', type: 'text' },
      { id: 'status', label: 'Status', type: 'text' },
      { id: 'createdAt', label: 'Created', type: 'date' },
      // Admin-only search column
      ...(isAdmin
        ? [{ id: 'internalCode', label: 'Internal Code', type: 'text' as const }]
        : []),
    ],
    [isAdmin],
  );
}
```

Same-options tip: if a field is both a form Select and a SmartSearch Select, share one options hook for both.

---

## 5. `useStoreHooks` (reactive store accessors)

Source: `src/components/core/hooks/useStoreHooks.ts`  
Consumer import (preferred): `venky-core/ui` (also re-exported via `venky-core/hooks`)

These hooks subscribe to the valtio store snapshot so components re-render when the relevant slice changes. Prefer them over reading `store.getState()` directly in React components.

### Row access

| Hook | Returns | Use when |
|------|---------|----------|
| `useCurrentRowSync(store)` | `Row<T> \| undefined` | **Forms** — sync snapshot; prevents cursor jump while typing |
| `useCurrentRow(store)` | `Row<T> \| undefined` | Display-only current row |
| `useCurrentDBRow(store)` | `DBRow<T> \| undefined` | Current row typed as DB row |
| `useCurrentRowId(store)` | `string \| undefined` | Current row id |
| `useCurrentRowIndex(store)` | `number \| undefined` | Index in `rowIds` |
| `useNextRow` / `usePreviousRow` | `Row<T> \| undefined` | Navigate neighbors |
| `useDBRows(store)` | `ReadonlyArray<DBRow<T>>` | **Lists** — rows from DB (fields guaranteed) |
| `useRows(store)` | `ReadonlyArray<Row<T>>` | Lists that may include unsaved/`NewRow` |
| `useRowIds(store)` | `ReadonlyArray<string>` | Ids only (tables) |
| `useRowAtId(store, id)` | `Row<T> \| undefined` | One row by id |
| `useRow(store)` | `Row<T> \| undefined` | Row from `RowIdProvider` context |
| `useRowValue(store, id, key)` | `T[K] \| undefined` | **Custom table cells** |
| `useValue(store, key)` | `T[K] \| undefined` | Field on current / context row |
| `useValueSetter(store, key)` | `(value) => void` | Setter for current row field |

### `useDBRows` vs `useRows`

| Hook | Type | Use when |
|------|------|----------|
| `useDBRows` | `DBRow<T>[]` | Queried rows; all fields required |
| `useRows` | `Row<T>[]` | May include new/unsaved rows (`NewRow` / partial) |

### State / status

| Hook | Returns | Use when |
|------|---------|----------|
| `useIsStoreLoading(store)` | `boolean` | Query in flight |
| `useIsStorePosting(store)` | `boolean` | Save in flight |
| `useIsStoreBusy(store)` | `boolean` | Loading **or** posting |
| `useIsStoreDirty(store)` | `boolean` | Any unsaved changes (incl. child dirty) |
| `useIsRowDirty(store, id)` | `boolean` | That row has originals |
| `useIsRowAttributeDirty(store, id, attr)` | `boolean` | One field dirty |
| `useRowAttributeOriginalValue(store, id, attr)` | `T[K] \| undefined` | Value before edit |
| `useStoreError(store)` | `string \| undefined` | Error message when status is error |
| `useStoreFieldErrors(store)` | field error map | Current row validation errors |
| `useCellErrors(store, rowId, attr)` | `string \| undefined` | One cell’s errors |
| `useStoreRowCount(store)` | `number \| undefined` | Total count (`includeCount`) |
| `useStoreSize(store)` | `number \| undefined` | Current page size (`rowIds.length`) |
| `useStoreOffset(store)` | `number` | Pagination offset |
| `useHasMoreRows(store)` | `boolean` | More pages available |

### Filters / sort / selection

| Hook | Returns |
|------|---------|
| `useStoreFilters(store)` | `[filters, setSmartSearchFilters]` |
| `useFullSortState(store)` | Full sort map |
| `useSortState(store, key)` | `[direction, ordinal]` for one column |
| `useSelectedRowIds(store)` | Selected ids |
| `useSelectedRows(store)` | Selected rows |
| `useIsRowSelected(store, id)` | Whether id selected |
| `useIsAllSelected(store)` | All visible selected |
| `useIsHeaderFiltersHidden(store?)` | Header filters collapsed |
| `useIsHeaderFilterDirty` / `useIsHeaderFilterApplied` | Header filter UI state |

### `usePreQuery` — client-side query rewrite

Runs before each store query (in addition to server DS `preQuery`):

```typescript
import { usePreQuery } from 'venky-core/ui';

usePreQuery(store, (query) => {
  query.match = { ...query.match, customerId };
  return query;
});
```

Use for **dynamic** filters from props/state. Static filters belong on `useStore({ match, filters })`.

### Form pattern (always `useCurrentRowSync`)

```typescript
import { useCurrentRowSync, useIsStoreDirty, useIsStorePosting } from 'venky-core/ui';

function EntityForm({ store }: { store: Store<Entity> }) {
  const row = useCurrentRowSync(store); // ✅ sync — prevents cursor jump
  const isDirty = useIsStoreDirty(store);
  const isPosting = useIsStorePosting(store);

  if (!row) return null;

  return (
    <form>
      <TextInput label="Name" store={store} attributeCode="name" />
      <Button disabled={isPosting || !isDirty}>Save</Button>
    </form>
  );
}
```

Do **not** use `useCurrentRow` in inputs — async snapshot can reset the caret.

### List pattern (`useDBRows`)

```typescript
import { useDBRows, useIsStoreLoading } from 'venky-core/ui';

function EntityList({ store }: { store: Store<Entity> }) {
  const rows = useDBRows(store);
  const isLoading = useIsStoreLoading(store);

  if (isLoading) return <Spinner />;

  return (
    <ul>
      {rows.map((row) => (
        <li key={row._id}>{row.name}</li>
      ))}
    </ul>
  );
}
```

### Custom cell pattern (`useRowValue`)

```typescript
import { useRowValue } from 'venky-core/ui';
import type { Store } from 'venky-core/common';

function NameCell({ store, rowId }: { store: Store<Entity>; rowId: string }) {
  const name = useRowValue(store, rowId, 'name');
  if (name == null) return <span className="text-muted-foreground text-xs">-</span>;
  return <span>{name}</span>;
}
```

---

## 6. `components/edit-form.tsx`

```typescript
'use client';

import { useCurrentRowSync, useIsStoreDirty, useIsStorePosting } from 'venky-core/ui';
import { TextInput, SelectInput } from 'venky-core/ui';
import type { Store } from 'venky-core/common';
import type { Entity } from '@/lib/common/ds/types/module/Entity';

export default function EditForm({ store }: { store: Store<Entity> }) {
  const row = useCurrentRowSync(store);
  const isDirty = useIsStoreDirty(store);
  const isPosting = useIsStorePosting(store);

  if (!row) return null;

  return (
    <div className="grid gap-4">
      <TextInput label="Name" store={store} attributeCode="name" required />
      <SelectInput
        label="Status"
        store={store}
        attributeCode="status"
        options={[
          { label: 'Draft', value: 'draft' },
          { label: 'Active', value: 'active' },
        ]}
      />
      {/* PageLayoutTemplate owns Save; show dirty/posting if custom toolbar */}
      <p className="text-muted-foreground text-xs">
        {isPosting ? 'Saving…' : isDirty ? 'Unsaved changes' : 'Up to date'}
      </p>
    </div>
  );
}
```

---

## 7. Rules (PageLayout + table + search)

| Rule | Description |
|------|-------------|
| PageShell | Only in `page.tsx` (or exported page wrapper) |
| PageLayoutTemplate | Only in `page-content.tsx` — not nested inside another PageShell |
| `includeCount: true` | Required for pagination |
| `dynamic(..., { ssr: false })` | Code-split heavy page-content |
| No extra ErrorBoundary/Suspense | PageShell already provides them |
| Never read `row.original.field` | Use `TableCell` / `useRowValue` |

---

## 8. DataSource lifecycle hooks

Hooks run on the server inside the same Postgres transaction as the DML (unless you skip DML). Register app DataSources via `ServerConfig.dataSources`.

### Hook reference

| Hook | When | Returns |
|------|------|---------|
| `preQuery` | Before query is built/run | Modified `Query<T>` |
| `preQuery2` | After `preQuery`, before SQL execute | `{ sql, params }` |
| `postQuery` | After rows are loaded | Modified `DBRow<T>[]` |
| `validateOne` | Per-row validation helper | Validated `Row<T>` |
| `beforeInsert` | Before insert | `{ rows, skipDML? }` |
| `afterInsert` | After insert | `DBRow<T>[]` |
| `beforeUpdate` | Before update | `{ rows, skipDML? }` |
| `afterUpdate` | After update | `DBRow<T>[]` |
| `beforeDelete` | Before delete | `DBRow<T>[]` |
| `afterDelete` | After delete | `DBRow<T>[]` |

**Notes**

- Throw `UserError` for user-facing failures.
- Audit columns are set by the framework — do not set them in hooks unless special-cased.
- `beforeUpdate` / `afterUpdate` may receive `previousRows` (same length/order as `rows`); `undefined` if current rows were not loaded (e.g. `skipQueryForUpdate`).
- Return `{ rows, skipDML: true }` from `beforeInsert` / `beforeUpdate` to skip the SQL write when appropriate.

### Query hooks

```typescript
export const EntityDataSource: DataSource<Entity> = {
  ...DefaultDataSource,

  preQuery: async ({ query, session, client }) => {
    if (!session.user.roles.includes('admin')) {
      query.filters = [...(query.filters || []), { userId: { is: session.user.id } }];
    }
    return query;
  },
};
```

```typescript
preQuery2: ({ query, sql, params, session }) => {
  const planId = query.match?.planId;
  if (planId) {
    params.push(planId);
    sql = sql.replace('WHERE', `WHERE plan_id = $${params.length} AND`);
  }
  return { sql, params };
},
```

```typescript
postQuery: async ({ rows, session }) => {
  return rows.map((row) => ({
    ...row,
    displayName: `${row.firstName} ${row.lastName}`,
  }));
},
```

### Insert / update / delete hooks

```typescript
import { UserError } from 'venky-core/common';

export const EntityDataSource: DataSource<Entity> = {
  ...DefaultDataSource,

  beforeInsert: async ({ rows, session }) => {
    for (const row of rows) {
      if (!row.name?.trim()) {
        throw new UserError('Name is required');
      }
      if (!row.status) {
        row.status = 'draft';
      }
    }
    return { rows };
  },

  afterInsert: async ({ rows, session, client }) => {
    return rows;
  },

  beforeUpdate: async ({ rows, session }) => {
    for (const row of rows) {
      if (row.status === 'published' && !row.publishedAt) {
        row.publishedAt = new Date().toISOString();
      }
    }
    return { rows };
  },

  afterUpdate: async ({ rows, client }) => {
    return rows;
  },

  beforeDelete: async ({ rows }) => {
    for (const row of rows) {
      if (row.isProtected) {
        throw new UserError('Cannot delete protected records');
      }
    }
    return rows;
  },

  afterDelete: async ({ rows }) => {
    return rows;
  },
};
```

### Status change with `previousRows`

```typescript
afterUpdate: async ({ rows, previousRows, session, client }) => {
  if (!previousRows) return rows;
  for (let i = 0; i < rows.length; i++) {
    const prev = previousRows[i];
    const row = rows[i];
    if (prev?.status !== row.status && row.status === 'Approved') {
      await sendEmail(
        {
          to: row.requestedByEmail ?? session.user.userName,
          subject: 'Request approved',
          text: `Your request (id: ${row.id}) has been approved.`,
        },
        client,
      );
    }
  }
  return rows;
},
```

### Cascade delete with `afterDelete`

```typescript
import type { DataSource, DBRow } from 'venky-core/common';
import { UserError } from 'venky-core/common';
import { DefaultDataSource } from 'venky-core/ds';
import type { PgPoolClient } from 'venky-core/server';
import type { Session } from 'venky-core/auth';
import type { Project } from '@/lib/common/ds/types/module/Project';

export const ProjectDS: DataSource<Project> = {
  ...DefaultDataSource,

  async afterDelete(props: {
    rows: DBRow<Project>[];
    session: Session;
    client: PgPoolClient;
  }): Promise<DBRow<Project>[]> {
    const { client, rows } = props;
    if (rows.length === 0) return rows;
    if (rows.length > 1) {
      throw new UserError('Bulk deletion is not supported.');
    }
    const projectId = rows[0].projectId;
    if (!projectId) return rows;

    await client.query(`DELETE FROM project_tasks WHERE project_id = $1`, [projectId]);
    await client.query(`DELETE FROM project_roles WHERE project_id = $1`, [projectId]);
    return rows;
  },
};
```

Use `DBRow<T>` (not `Row<T>`), import `Session` from `venky-core/auth`, explicit `Promise<DBRow<T>[]>`, same transaction as delete.

### Real core examples (`Users`)

```typescript
beforeInsert: async ({ rows, client }) => {
  for (const row of rows) {
    row.failedLoginAttempts = 0;
    row.previousPasswordHashes = [];
    row.locked = false;
    row.startDate = row.startDate ?? new Date().toISOString();
    row.settings = row.settings ?? {};
    row.userName = row.userName.toLowerCase().trim();
    row.email = row.email.toLowerCase().trim();
    // ... hash password / optional welcome email ...
  }
  return { rows };
},

afterUpdate: async ({ rows, client }) => {
  for (const row of rows) {
    if (row.forcePasswordChange || row.locked || (row.endDate && isPast(parseISO(row.endDate)))) {
      await signOutAllUserSessions(client, row.userName);
    }
  }
  return rows;
},
```

Codegen template (commented `preQuery`):

```typescript
// preQuery: async ({ query, session }) => {
//   const customerName = checkAndGetCustomerName(session);
//   query.match = { ...query.match, customerName };
//   return query;
// },
```

### Wire DS in the consumer

```typescript
// src/lib/server/ds/defs/module/EntityDS.ts
export const EntityDataSource: DataSource<Entity> = {
  ...DefaultDataSource,
  id: 'Entity',
  tableName: 'entity',
  attributes: [/* ... */],
  access: [/* ... */],
  preQuery: async ({ query, session }) => {
    return query;
  },
  beforeInsert: async ({ rows }) => {
    return { rows };
  },
};
```

Merge into `ServerConfig.dataSources` and call `initVenkyApp` — hooks run on `/api/ds` automatically.

---

## 9. Actions, `useQuery`, and `WithActionData`

Use **DataSource + `useStore`** for CRUD/tables. Use **actions + `useQuery` / `WithActionData`** for charts, custom SQL, multi-table analytics, and non-CRUD mutations.

| Use case | Solution |
|----------|----------|
| CRUD / paginated tables | DataSource + `useStore` |
| Charts / aggregations / reports | **Actions** + `useQuery` / `WithActionData` |
| Custom business mutations | **Actions** + `useMutation` |
| Webhooks / file streaming | API routes |

### Define an action

```typescript
// src/app/(secure)/module/feature/action.ts
import type { PgPoolClient } from 'venky-core/server';
import type { Session } from 'venky-core/auth';
import { UserError } from 'venky-core/common';

export async function getSalesChart(
  client: PgPoolClient,
  session: Session,
  startDate: string,
  endDate: string,
  groupBy: 'day' | 'week' | 'month',
): Promise<Array<{ date: string; revenue: number; orders: number }>> {
  const result = await client.query(
    `SELECT DATE_TRUNC($3, order_date) as date,
            SUM(total_amount) as revenue,
            COUNT(*) as orders
     FROM orders
     WHERE order_date BETWEEN $1 AND $2
     GROUP BY 1
     ORDER BY 1`,
    [startDate, endDate, groupBy],
  );
  return result.rows;
}

export async function updateEntityStatus(
  client: PgPoolClient,
  session: Session,
  entityId: string,
  status: 'active' | 'inactive',
) {
  if (!session.user.roles.includes('admin')) {
    throw new UserError('You do not have permission');
  }
  const result = await client.query(
    `UPDATE entity SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
    [status, entityId],
  );
  return result.rows[0];
}
```

### Register in the consumer

```typescript
// src/lib/server/actions/index.ts
import type { Session } from 'venky-core/auth';
import type { PgPoolClient } from 'venky-core/server';
import { coreActions } from 'venky-core/server';
import { getSalesChart, updateEntityStatus } from '@/app/(secure)/module/feature/action';

export const ACTIONS = {
  ...coreActions.ACTIONS,
  getSalesChart,
  updateEntityStatus,
};

export type ActionName = keyof typeof ACTIONS;

export const ACTION_ACCESS_ROLES: Record<ActionName, string[]> = {
  ...coreActions.ACTION_ACCESS_ROLES,
  getSalesChart: ['all_users'],
  updateEntityStatus: ['admin'],
};

export const WORKFLOW_CALLABLE_ACTIONS: readonly string[] = [...coreActions.WORKFLOW_CALLABLE_ACTIONS];

export type ActionParams<T extends ActionName> = (typeof ACTIONS)[T] extends (
  client: PgPoolClient,
  session: Session,
  ...args: infer P extends unknown[]
) => any
  ? P
  : never;

export type ActionOutput<T extends ActionName> = ReturnType<(typeof ACTIONS)[T]>;
```

Pass `ACTIONS` / `ACTION_ACCESS_ROLES` into `ServerConfig` (same as consumer-repo `server-config.ts`).

**Access roles:** `'public'` · `'all_users'` · `'admin'` · any custom role string.

### Typed `useQuery` wrapper (consumer)

`venky-core/client` exports **`useQueryBase`**. Core’s typed `useQuery` binds to core action names — consumers add a thin wrapper:

```typescript
// src/lib/core/client/useQuery.ts
'use client';

import {
  useQueryBase,
  useMutationBase,
  useSuspenseQueryBase,
  prefetchQueryBase,
  type QueryOptions,
  type QueryResult,
  type SuspenseQueryOptions,
  type MutationOptionsBase,
} from 'venky-core/client';
import type { ActionName, ActionOutput, ActionParams } from '@/lib/server/actions';

export function useQuery<T extends ActionName>(
  name: T,
  ...params: ActionParams<T>
): QueryResult<Awaited<ActionOutput<T>>> {
  return useQueryBase<Awaited<ActionOutput<T>>>(name, {}, ...params);
}

export function useQueryWithOptions<T extends ActionName>(
  name: T,
  options: QueryOptions,
  ...params: ActionParams<T>
): QueryResult<Awaited<ActionOutput<T>>> {
  return useQueryBase<Awaited<ActionOutput<T>>>(name, options, ...params);
}

export function useSuspenseQuery<T extends ActionName>(
  name: T,
  options: SuspenseQueryOptions,
  ...params: ActionParams<T>
): Awaited<ActionOutput<T>> {
  return useSuspenseQueryBase<Awaited<ActionOutput<T>>>(name, options, ...params);
}

export function useMutation<T extends ActionName>(
  name: T,
  options?: MutationOptionsBase<Awaited<ActionOutput<T>>>,
) {
  return useMutationBase<Awaited<ActionOutput<T>>>(name, options);
}

export { prefetchQueryBase as prefetchQuery };
export { invalidateQuery, invalidateQueries, invalidateAllQueries } from 'venky-core/client';
```

### `useQuery` usage

```typescript
import { useQuery } from '@/lib/core/client/useQuery';

function ChartComponent({ startDate, endDate }: { startDate: string; endDate: string }) {
  const result = useQuery('getSalesChart', startDate, endDate, 'month');

  if (result.status === 'loading') return <Loader />;
  if (result.status === 'error') return <Error message={result.error} />;

  return <Chart data={result.data} />;
}
```

```typescript
const result = useQueryWithOptions('getSalesChart', {
  staleTime: 60_000,
  refetchOnWindowFocus: true,
  refetchInterval: 30_000,
  enabled: !!startDate,
  retry: 2,
}, startDate, endDate, 'month');
```

### `useMutation`

```typescript
import { useMutation } from '@/lib/core/client/useQuery';

function UpdateButton({ entityId }: { entityId: string }) {
  const updateStatus = useMutation('updateEntityStatus', {
    invalidateOnSuccess: ['getSalesChart'],
    invalidateStoresOnSuccess: ['Entity'],
  });

  return (
    <Button onClick={() => updateStatus(entityId, 'active')}>Activate</Button>
  );
}
```

### `WithActionData` (render-prop helper)

Core uses this for admin monitors (e.g. Activity). It wraps `useQuery` and handles loading/error. Copy into the consumer (typed to your `ActionName`) or keep the same shape:

```typescript
// src/components/WithActionData.tsx
'use client';

import { useQuery } from '@/lib/core/client/useQuery';
import type { ActionName, ActionOutput, ActionParams } from '@/lib/server/actions';

export default function WithActionData<T extends ActionName>({
  action,
  children,
  params = [] as unknown as ActionParams<T>,
  fallback,
  errorCard,
}: {
  action: T;
  children: (data: Awaited<ActionOutput<T>>) => React.ReactNode;
  params?: ActionParams<T>;
  fallback?: React.ReactNode;
  errorCard?: (error: string) => React.ReactNode;
}): React.ReactNode {
  const result = useQuery(action, ...params);

  if (result.status === 'error') {
    return errorCard ? errorCard(result.error) : <div>{result.error}</div>;
  }
  if (result.status === 'loading') {
    return fallback ?? <div>Loading…</div>;
  }
  return children(result.data);
}
```

**Same example as core Activity monitor:**

```typescript
<WithActionData<'getActivityEvents'>
  action="getActivityEvents"
  params={[filters]}
  fallback={<ActivitySkeleton />}
>
  {(events) => (
    <ActivityMonitorContent events={events} /* ... */ />
  )}
</WithActionData>
```

### Cache helpers

```typescript
import { invalidateQuery, invalidateQueries } from 'venky-core/client';

invalidateQuery('getSalesChart');
invalidateQuery('getEntity', '123');
invalidateQueries(['getSalesChart', 'getEntityCount']);
```

---

## 10. Sidebar (teams + `adminModules`)

Sidebar structure is **`ServerTeam[]`**: teams → modules → page groups → pages. Core ships **`adminModules`** from `venky-core/server/sidebar`.

### `components/sidebar/moduleIndex.ts`

```typescript
import { adminModules } from 'venky-core/server/sidebar';
import type { ServerTeam } from 'venky-core/ui';

export const adminPortal: ServerTeam = {
  name: 'Administration',
  logo: 'MiniLogo',
  teamPath: '/admin',
  modules: adminModules,
  oneLevelNav: [],
};

// App product team (example)
export const productTeam: ServerTeam = {
  name: 'Entities',
  logo: 'Box',
  teamPath: '/app',
  modules: [
    {
      title: 'Work',
      modulePath: '/app',
      pageGroups: [
        {
          title: 'Master data',
          groupPath: '/master',
          icon: 'Database',
          pages: [
            {
              title: 'Entities',
              pagePath: '/entities',
              icon: 'List',
              roles: ['all_users'],
            },
          ],
        },
      ],
    },
  ],
  oneLevelNav: [],
};

export const teams: ServerTeam[] = [productTeam, adminPortal];
```

Pass `teams` into `ServerConfig` / `AppProvider` the same way as consumer-repo.

**URL shape:** `{teamPath}{groupPath?}{pagePath}` — e.g. `/admin` + `/config` + `/users` → `/admin/config/users`. Mount Next routes to match.

### `components/sidebar/actions.ts`

```typescript
'use client';

import { usePathname } from 'next/navigation';
import { showError } from 'venky-core/ui';
import type { PageItem, SidebarAction, Team } from 'venky-core/ui';

export function useSidebarActions() {
  return (actionName: SidebarAction, _path: string) => {
    // Handle known SidebarAction names (augment SidebarActionMap for app actions)
    showError(`Unknown sidebar action: ${actionName}`);
  };
}

export function isSidebarItemActive(pathname: string, item: PageItem, team: Team): boolean {
  const fullUrl = `${team.teamPath}${item.pagePath}`;
  if (pathname.startsWith(fullUrl)) return true;
  return team.oneLevelNav.some(
    (p) => item.pagePath === p.parentPagePath && pathname.startsWith(`${team.teamPath}${p.pagePath}`),
  );
}
```

Augment sidebar action names in the consumer:

```typescript
// e.g. src/types/sidebar-actions.d.ts
declare module 'venky-core/ui' {
  interface SidebarActionMap {
    openEntityWizard: null;
  }
}
```

### Related sidebar UI exports (`venky-core/ui`)

| Export | Purpose |
|--------|---------|
| `AppProvider` | Wraps secure layout; takes teams / branding |
| `adminModules` | Via `venky-core/server/sidebar` — admin Config + Monitoring pages |
| `ServerTeam` / `PageItem` | Types for menu definitions |
| `appSidebarIcons` / `AppIcon` | Icon registry (augmentable) |
| `useHideSidebar` | Hide chrome on a page |
| `useTeamContext` | Current team in the shell |

---

## Related

- Consumer guide: [CONSUMER-GUIDE.md](./CONSUMER-GUIDE.md)
- Internal skills: `.cursor/skills/venky-nextjs-patterns/` (actions-reference), `venky-data-patterns/`, `venky-ui-patterns/`

