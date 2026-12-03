import type { FeeTier } from '@orida/shared'
import { DEFAULT_FEE_TIERS } from '@orida/shared'
import { z } from 'zod'
import { sql } from '../../db/client'

const feesSchema = z
  .array(
    z.object({
      uptoM: z.number().int().nonnegative().nullable(),
      fee: z.number().int().positive(),
    }),
  )
  .min(1)

export async function getFeeTiers(): Promise<readonly FeeTier[]> {
  const [row] = await sql<{ value: unknown }[]>`
    SELECT value FROM app_config WHERE key = 'fees' LIMIT 1
  `
  if (!row) return DEFAULT_FEE_TIERS

  const parsed = feesSchema.safeParse(row.value)
  return parsed.success ? parsed.data : DEFAULT_FEE_TIERS
}
