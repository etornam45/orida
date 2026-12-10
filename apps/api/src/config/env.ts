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
  S3_SECRET_KEY: z.string().default('minioadminminioadmin'),
  S3_PUBLIC_BASE_URL: z.string().optional(),
  S3_FORCE_PATH_STYLE: z
    .string()
    .optional()
    .transform((value) => value !== 'false'),
  S3_PRESIGN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  MAX_UPLOAD_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(10 * 1024 * 1024),
  SMS_PROVIDER: z.enum(['dev', 'hubtel', 'arkesel', 'mnotify']).default('dev'),
  SMS_SENDER_ID: z.string().default('Orida'),
  ARKESEL_API_KEY: z.string().optional(),
  MNOTIFY_API_KEY: z.string().optional(),
  HUBTEL_SMS_CLIENT_ID: z.string().optional(),
  HUBTEL_SMS_CLIENT_SECRET: z.string().optional(),
  PAYMENT_PROVIDER: z.enum(['dev', 'paystack', 'hubtel']).default('dev'),
  PAYSTACK_SECRET_KEY: z.string().optional(),
  PAYSTACK_WEBHOOK_SECRET: z.string().optional(),
  HUBTEL_CLIENT_ID: z.string().optional(),
  HUBTEL_CLIENT_SECRET: z.string().optional(),
  HUBTEL_MERCHANT_ACCOUNT: z.string().optional(),
  // Public URL Hubtel posts payment results to, e.g. https://api.example.com/v1/webhooks/hubtel
  HUBTEL_CALLBACK_URL: z.string().optional(),
  GOOGLE_MAPS_API_KEY: z.string().optional(),
  GOOGLE_GEO_DAILY_CAP: z.coerce.number().int().positive().default(1_000),
  EXPO_ACCESS_TOKEN: z.string().optional(),
  ADMIN_PHONES: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((phone) => phone.trim())
        .filter(Boolean),
    ),
  RIDER_MIN_ONLINE_AVAILABLE: z.coerce.number().int().nonnegative().default(400),
  DUNNING_RESTRICT_AFTER_DAYS: z.coerce.number().int().positive().default(2),
  DUNNING_BLOCK_AFTER_DAYS: z.coerce.number().int().positive().default(7),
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
    if (parsed.data.SMS_PROVIDER === 'arkesel' && !parsed.data.ARKESEL_API_KEY) {
      throw new Error('ARKESEL_API_KEY is required when SMS_PROVIDER=arkesel')
    }
    if (parsed.data.SMS_PROVIDER === 'mnotify' && !parsed.data.MNOTIFY_API_KEY) {
      throw new Error('MNOTIFY_API_KEY is required when SMS_PROVIDER=mnotify')
    }
    if (
      parsed.data.SMS_PROVIDER === 'hubtel' &&
      !(parsed.data.HUBTEL_SMS_CLIENT_ID ?? parsed.data.HUBTEL_CLIENT_ID)
    ) {
      throw new Error(
        'HUBTEL_SMS_CLIENT_ID or HUBTEL_CLIENT_ID is required when SMS_PROVIDER=hubtel',
      )
    }
    if (parsed.data.PAYMENT_PROVIDER === 'dev') {
      throw new Error('PAYMENT_PROVIDER=dev is not allowed in production')
    }
    if (parsed.data.PAYMENT_PROVIDER === 'paystack' && !parsed.data.PAYSTACK_SECRET_KEY) {
      throw new Error('PAYSTACK_SECRET_KEY is required when PAYMENT_PROVIDER=paystack')
    }
    if (parsed.data.PAYMENT_PROVIDER === 'hubtel' && !parsed.data.HUBTEL_CLIENT_ID) {
      throw new Error('HUBTEL_CLIENT_ID is required when PAYMENT_PROVIDER=hubtel')
    }
    if (
      parsed.data.PAYMENT_PROVIDER === 'hubtel' &&
      (!parsed.data.HUBTEL_CLIENT_SECRET ||
        !parsed.data.HUBTEL_MERCHANT_ACCOUNT ||
        !parsed.data.HUBTEL_CALLBACK_URL)
    ) {
      throw new Error(
        'HUBTEL_CLIENT_SECRET, HUBTEL_MERCHANT_ACCOUNT and HUBTEL_CALLBACK_URL are required when PAYMENT_PROVIDER=hubtel',
      )
    }
  }

  return parsed.data
}

export const env = loadEnv()
