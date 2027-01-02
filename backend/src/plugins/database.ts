import { readFile } from 'node:fs/promises';
import type { Env } from '../config/env.ts';
import fp from 'fastify-plugin';
import postgres from 'postgres';
import type { FastifyInstance } from 'fastify';

async function loadTlsOptions(config: Env) {
  if (config.DATABASE_SSL === 'off') return false;

  const caPath = config.DATABASE_SSL_CA_PATH;
  if (!caPath) {
    throw new Error('DATABASE_SSL_CA_PATH is missing');
  }

  const ca = await readFile(caPath, 'utf8');
  return { ca, rejectUnauthorized: true };
}

async function databasePlugin(app: FastifyInstance): Promise<void> {
  const sql = postgres(app.config.DATABASE_URL, {
    ssl: await loadTlsOptions(app.config),
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
    onnotice: (notice) => {
      app.log.warn({ notice }, 'PostgreSQL notice');
    },
  });

  try {
    await sql`SELECT 1`;
    app.log.info('Database connected and healthy');
  } catch (err) {
    app.log.fatal({ err }, 'Database health check failed on startup');
    throw err;
  }

  app.decorate('db', sql);

  app.addHook('onClose', async () => {
    await sql.end();
  });
}

export default fp(databasePlugin, {
  name: 'database',
  dependencies: ['config'],
});
