import type postgres from 'postgres'

export type QueueSql = postgres.Sql | postgres.TransactionSql

export interface TaskCtx {
  jobId: number
  attempt: number
  signal: AbortSignal
}

export interface TaskDef {
  run: (payload: any, ctx: TaskCtx) => Promise<void>
  timeoutMs?: number
  backoffSec?: number
}

export interface EnqueueOpts {
  delayMs?: number
  key?: string
  priority?: number
  maxAttempts?: number
}
