import { withDBSessionRoute } from '@/lib/core/server/withDBRoutes';
import type { Session } from '@/auth';
import type { PgPoolClient } from '@/lib/core/server/db';
import { UserError } from '@/lib/core/common/error';

const SYSTEM_SCHEMAS = new Set(['information_schema', 'pg_catalog', 'pg_toast']);

/** Schemas from VENKY_PG_SEARCH_PATH (default: core,public). */
function allowedSchemas(): string[] {
  const raw = process.env.VENKY_PG_SEARCH_PATH || 'core,public';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !SYSTEM_SCHEMAS.has(s));
}

export const GET = withDBSessionRoute(async (client: PgPoolClient, session: Session) => {
  if (process.env.ENABLE_SQL_BROWSER !== 'true') {
    throw new UserError('SQL browser is disabled');
  }
  // Check admin role
  if (!session.user.roles.includes('admin')) {
    throw new UserError('Access restricted to admins');
  }

  const schemasFilter = allowedSchemas();
  if (schemasFilter.length === 0) {
    return Response.json({ status: 'OK', schemas: [] });
  }

  // Prefer the app schema (`core`) when present in search_path.
  const preferredSchema = schemasFilter.includes('core') ? 'core' : schemasFilter[0];

  const schemaQuery = `
    SELECT
      table_schema,
      table_name,
      table_type
    FROM information_schema.tables
    WHERE table_schema = ANY($1::text[])
    ORDER BY
      CASE WHEN table_schema = $2 THEN 0 ELSE 1 END,
      table_schema,
      table_type,
      table_name
    LIMIT 1000
  `;

  const result = await client.query<{
    table_schema: string;
    table_name: string;
    table_type: string;
  }>(schemaQuery, [schemasFilter, preferredSchema]);

  // Group by schema
  const schemas: Record<string, { tables: string[]; views: string[] }> = {};

  for (const row of result.rows) {
    const { table_schema, table_name, table_type } = row;

    if (!schemas[table_schema]) {
      schemas[table_schema] = { tables: [], views: [] };
    }

    if (table_type === 'BASE TABLE') {
      schemas[table_schema].tables.push(table_name);
    } else if (table_type === 'VIEW') {
      schemas[table_schema].views.push(table_name);
    }
  }

  // Keep search_path order; expand the preferred app schema by default.
  const schemaTree = schemasFilter
    .filter((schemaName) => schemas[schemaName])
    .map((schemaName) => {
      const schemaData = schemas[schemaName];
      return {
        name: schemaName,
        type: 'schema' as const,
        expanded: schemaName === preferredSchema,
        children: [
          ...schemaData.tables.map((tableName) => ({
            name: tableName,
            type: 'table' as const,
            expanded: false,
          })),
          ...schemaData.views.map((viewName) => ({
            name: viewName,
            type: 'view' as const,
            expanded: false,
          })),
        ],
      };
    });

  return Response.json({
    status: 'OK',
    schemas: schemaTree,
  });
});
