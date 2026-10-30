import { z } from 'zod'

const boolFromEnv = z
  .string()
  .optional()
  .transform((value) => value === 'true' || value === '1')

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().default('postgres://orida:orida@localhost:55432/orida'),
  TEST_DATABASE_URL: z.string().optional(),
  RUN_MIGRATIONS: boolFromEnv.default(true),
  JWT_SECRET: z.string().min(32).default('dev-only-change-me-please-32-chars-min'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  ALLOWED_ORIGINS: z
    .string()
    .default('http://localhost:8081,http://localhost:5173')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  TRUST_PROXY: boolFromEnv,
  GIT_SHA: z.string().default('dev'),
  S3_ENDPOINT: z.string().default('http://localhost:9000'),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().default('orida'),
  S3_ACCESS_KEY: z.string().default('minioadmin'),
  S3_SECRET_KEY: z.string().default('minioadmin'),
  SMS_PROVIDER: z.enum(['dev', 'hubtel', 'arkesel', 'mnotify']).default('dev'),
  SMS_SENDER_ID: z.string().default('Orida'),
})

export type Env = z.infer<typeof envSchema>

function loadEnv(): Env {
  const parsed = envSchema.safeParse(Bun.env)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    throw new Error(`Invalid environment configuration:\n${issues.join('\n')}`)
  }

  if (parsed.data.NODE_ENV === 'production') {
    if (!Bun.env.JWT_SECRET || Bun.env.JWT_SECRET.length < 32) {
      throw new Error('JWT_SECRET must be set to at least 32 characters in production')
    }
    if (parsed.data.SMS_PROVIDER === 'dev') {
      throw new Error('SMS_PROVIDER=dev is not allowed in production')
    }
  }

  return parsed.data
}

export const env = loadEnv()
