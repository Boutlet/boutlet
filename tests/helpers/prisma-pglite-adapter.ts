import { EventEmitter } from 'node:events';

import type { PGlite } from '@electric-sql/pglite';
import { PrismaPg } from '@prisma/adapter-pg';

/** Exercise the real generated client and PrismaPg encoder/decoder with no socket.
 * The pool is replaced before the client can run any query. PGlite owns all data.
 */
export async function prismaPgliteAdapter(memory: PGlite) {
  const factory = new PrismaPg({
    host: 'unused.invalid',
    user: 'test',
    database: 'test',
    password: 'test',
  });
  const adapter = await factory.connect();
  const pool = adapter.underlyingDriver();
  pool.query = (async (query: string | { text: string; values?: unknown[] }) => {
    const request = typeof query === 'string' ? { text: query, values: [] } : query;
    const result = await memory.query<Record<string, unknown>>(
      request.text,
      request.values ?? [],
    );
    return {
      fields: result.fields,
      // PrismaPg normally requests these PostgreSQL types as text. PGlite has
      // already parsed them, so restore their wire representation for its decoder.
      rows: result.rows.map((row) =>
        result.fields.map((field) => {
          const value = row[field.name];
          if (value instanceof Date) return value.toISOString();
          if ([114, 3802].includes(field.dataTypeID) && value !== null)
            return JSON.stringify(value);
          return value;
        }),
      ),
      rowCount: result.affectedRows ?? result.rows.length,
    };
  }) as typeof pool.query;
  pool.connect = (async () =>
    Object.assign(new EventEmitter(), {
      query: pool.query.bind(pool),
      release() {},
    })) as typeof pool.connect;
  factory.connect = async () => adapter;
  return factory;
}
