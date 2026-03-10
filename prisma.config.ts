import 'dotenv/config';

import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'app/.server/db/prisma',
  migrations: {
    path: 'app/.server/db/prisma/migrations',
  },
  datasource: {
    url: env('POSTGRESQL_URL'),
  },
});
