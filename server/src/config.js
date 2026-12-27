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

  const { NODE_ENV, PORT, MONGODB_URI, JWT_SECRET, LOG_LEVEL, CLIENT_ORIGIN } =
    result.data;

  return Object.freeze({
    nodeEnv: NODE_ENV,
    port: PORT,
    mongodbUri: MONGODB_URI,
    jwtSecret: JWT_SECRET,
    logLevel: LOG_LEVEL,
    clientOrigin: CLIENT_ORIGIN,
  });
}
