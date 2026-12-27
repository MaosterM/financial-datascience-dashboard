import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  MONGODB_URI: z
    .string({ error: 'is required' })
    .regex(/^mongodb(\+srv)?:\/\//, {
      error: 'must start with mongodb:// or mongodb+srv://',
    }),
  JWT_SECRET: z.string({ error: 'is required' }).min(32, {
    error: 'must be at least 32 random characters, see .env.example',
  }),
  TWO_FACTOR_KEY: z
    .string({ error: 'is required' })
    .regex(/^[0-9a-f]{64}$/i, {
      error: 'must be 64 hexadecimal characters, see .env.example',
    })
    .transform((hex) => Buffer.from(hex, 'hex')),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  CLIENT_ORIGIN: z
    .string()
    .refine((value) => URL.canParse(value) && new URL(value).origin === value, {
      error:
        'must be an origin such as https://app.example.com, without a path or a trailing slash',
    })
    .default('http://localhost:4200'),
});

/**
 * Read settings from environment variables, once, at startup.
 * Throws a readable error listing every problem. Values are never
 * included in the error, because some of them are secrets.
 */
export function loadConfig(env = process.env) {
  const result = EnvSchema.safeParse(env);

  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${problems}`);
  }

  const settings = result.data;

  return Object.freeze({
    nodeEnv: settings.NODE_ENV,
    port: settings.PORT,
    mongodbUri: settings.MONGODB_URI,
    jwtSecret: settings.JWT_SECRET,
    twoFactorKey: settings.TWO_FACTOR_KEY,
    logLevel: settings.LOG_LEVEL,
    clientOrigin: settings.CLIENT_ORIGIN,
  });
}
