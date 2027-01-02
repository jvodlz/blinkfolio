import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.ts';

const base = {
  ALLOWED_ORIGINS: 'http://localhost:5173',
  REDIS_URL: 'redis://localhost:6379',
  DATABASE_URL: 'postgresql://user:password@localhost:5432/testdb',
};

const CA_PATH = '/tmp/test-ca.crt';

describe('validateEnv: database TLS', () => {
  it('defaults to verify-full', () => {
    const env = validateEnv({ ...base, DATABASE_SSL_CA_PATH: CA_PATH });

    expect(env).toHaveProperty('DATABASE_SSL', 'verify-full');
  });

  it('rejects off in productions', () => {
    expect(() =>
      validateEnv({ ...base, NODE_ENV: 'production', DATABASE_SSL: 'off' })
    ).toThrow(/DATABASE_SSL:/);
  });

  it.each([undefined, ''])(
    'rejects verify-full when the CA path is %j',
    (path) => {
      expect(() =>
        validateEnv({ ...base, DATABASE_SSL_CA_PATH: path })
      ).toThrow(/DATABASE_SSL_CA_PATH:/);
    }
  );

  it.each(['development', 'test'])(
    'accepts off without a CA path in %s',
    (nodeEnv) => {
      const env = validateEnv({
        ...base,
        NODE_ENV: nodeEnv,
        DATABASE_SSL: 'off',
      });

      expect(env).toHaveProperty('DATABASE_SSL', 'off');
    }
  );

  it('accepts verify-full with a CA path in production', () => {
    const env = validateEnv({
      ...base,
      NODE_ENV: 'production',
      DATABASE_SSL: 'verify-full',
      DATABASE_SSL_CA_PATH: CA_PATH,
    });

    expect(env).toHaveProperty('DATABASE_SSL_CA_PATH', CA_PATH);
  });

  it.each(['require', 'VERIFY-FULL'])('rejects the value %s', (value) => {
    expect(() =>
      validateEnv({
        ...base,
        DATABASE_SSL: value,
        DATABASE_SSL_CA_PATH: CA_PATH,
      })
    ).toThrow(/DATABASE_SSL:/);
  });
});
