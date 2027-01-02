import { readFile } from 'node:fs/promises';
import Fastify from 'fastify';
import fp from 'fastify-plugin';
import postgres from 'postgres';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../config/env.ts';
import databasePlugin from './database.ts';

vi.mock('postgres', () => ({ default: vi.fn() }));
vi.mock('node:fs/promises', () => ({ readFile: vi.fn() }));

const DATABASE_URL = 'postgresql://user:password@localhost:5432/test.db';
const CA_PATH = '/tmp/test-ca.crt';
const FAKE_CA = 'some certificate contents';

async function startApp(config: Partial<Env>) {
  const app = Fastify({ logger: false });
  const fakeConfig = fp(
    async (instance) => {
      instance.decorate('config', config as Env);
    },
    { name: 'config' }
  );

  app.register(fakeConfig);
  app.register(databasePlugin);
  await app.ready();
  return app;
}

describe('databasePlugin: TLS', () => {
  beforeEach(() => {
    const fakeSql = Object.assign(vi.fn().mockResolvedValue([]), {
      end: vi.fn(),
    });
    vi.mocked(postgres).mockReturnValue(
      fakeSql as unknown as ReturnType<typeof postgres>
    );
    vi.mocked(readFile).mockResolvedValue(FAKE_CA);
  });

  it('verifies the server against the configured CA', async () => {
    const app = await startApp({
      DATABASE_URL,
      DATABASE_SSL: 'verify-full',
      DATABASE_SSL_CA_PATH: CA_PATH,
    });

    expect(postgres).toHaveBeenCalledWith(
      DATABASE_URL,
      expect.objectContaining({
        ssl: { ca: FAKE_CA, rejectUnauthorized: true },
      })
    );

    await app.close();
  });

  it('connects without TLS, and reads no CA, when off', async () => {
    const app = await startApp({ DATABASE_URL, DATABASE_SSL: 'off' });

    expect(readFile).not.toHaveBeenCalled();
    expect(postgres).toHaveBeenCalledWith(
      DATABASE_URL,
      expect.objectContaining({ ssl: false })
    );

    await app.close();
  });

  it('fails startup when the CA file cannot be read', async() => {
    vi.mocked(readFile).mockRejectedValue(new Error('EOENT: no such file'));

    await expect(
        startApp({
            DATABASE_URL,
            DATABASE_SSL: 'verify-full',
            DATABASE_SSL_CA_PATH: CA_PATH
        }),
    ).rejects.toThrow('EOENT');

    expect(postgres).not.toHaveBeenCalled();
  })
});
