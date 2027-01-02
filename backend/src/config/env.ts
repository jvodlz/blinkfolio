import * as z from 'zod';

const fieldsSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  ALLOWED_ORIGINS: z
    .string()
    .min(1)
    .transform((val) => val.split(',').map((s) => s.trim())),
  HOST: z.string().default('::'),
  REDIS_URL: z.url(),
  DATABASE_URL: z.url(),
  DATABASE_SSL: z.enum(['verify-full', 'off']).default('verify-full'),
  DATABASE_SSL_CA_PATH: z.string().min(1).optional(),
});

type Fields = z.infer<typeof fieldsSchema>;

function hasCaPathIfVerifying(env: Fields): boolean {
  if (env.DATABASE_SSL === 'off') return true;
  return env.DATABASE_SSL_CA_PATH !== undefined;
}

function keepsTlsOnInProduction(env: Fields): boolean {
  if (env.NODE_ENV !== 'production') return true;
  return env.DATABASE_SSL === 'verify-full';
}

const envSchema = fieldsSchema
  .refine(hasCaPathIfVerifying, {
    path: ['DATABASE_SSL_CA_PATH'],
    message: 'Required when DATABASE_SSL is verify-full',
  })
  .refine(keepsTlsOnInProduction, {
    path: ['DATABASE_SSL'],
    message: 'Cannot be off in production',
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');

    throw new Error(`Invalid environment variables:\n${formatted}`);
  }

  return result.data;
}
