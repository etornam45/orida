import type postgres from 'postgres'

type Tx = postgres.TransactionSql

export async function insertWebhookEvent(
  tx: Tx,
  input: { provider: string; eventId: string; payload: unknown },
): Promise<{ id: string } | null> {
  const [row] = await tx<{ id: string }[]>`
    INSERT INTO webhook_events (id, provider, event_id, payload)
    VALUES (${Bun.randomUUIDv7()}, ${input.provider}, ${input.eventId}, ${JSON.stringify(input.payload)}::jsonb)
    ON CONFLICT (provider, event_id) DO NOTHING
    RETURNING id
  `
  return row ?? null
}

export async function markWebhookProcessed(tx: Tx, id: string): Promise<void> {
  await tx`UPDATE webhook_events SET processed_at = now() WHERE id = ${id}`
}
