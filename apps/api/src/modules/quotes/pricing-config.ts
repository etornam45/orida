import type { PricingConfig } from '@orida/shared'
import { DEFAULT_PRICING } from '@orida/shared'
import { z } from 'zod'
import { sql } from '../../db/client'

const pricingSchema = z
  .object({
    base: z.number().int().positive(),
    perKm: z.number().int().positive(),
    minFactor: z.number().positive(),
    maxFactor: z.number().positive(),
  })
  .refine((value) => value.minFactor <= value.maxFactor, {
    message: 'minFactor must not exceed maxFactor',
  })

export async function getPricingConfig(): Promise<PricingConfig> {
  const [row] = await sql<{ value: unknown }[]>`
    SELECT value FROM app_config WHERE key = 'pricing' LIMIT 1
  `
  if (!row) return DEFAULT_PRICING

  const parsed = pricingSchema.safeParse(row.value)
  return parsed.success ? parsed.data : DEFAULT_PRICING
}
