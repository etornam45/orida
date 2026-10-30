process.env.NODE_ENV = 'test'
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://orida:orida@localhost:55432/orida_test'
process.env.JWT_SECRET ??= 'test-secret-that-is-at-least-32-characters-long'
process.env.RUN_MIGRATIONS = 'false'
process.env.TRUST_PROXY = 'false'
process.env.SMS_PROVIDER = 'dev'
