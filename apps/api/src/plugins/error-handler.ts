import { ApiError } from '@orida/shared'
import { Elysia } from 'elysia'
import { logger } from '../lib/logger'
import { requestId } from './request-id'

export const errorHandler = new Elysia({ name: 'error-handler' })
  .use(requestId)
  .onError({ as: 'global' }, ({ code, error, set, requestId }) => {
    if (error instanceof ApiError) {
      set.status = error.status
      return {
        code: error.code,
        message: error.message,
        requestId,
        ...(error.details === undefined ? {} : { details: error.details }),
      }
    }

    if (code === 'VALIDATION') {
      set.status = 422
      const details = 'all' in error ? error.all : undefined
      return {
        code: 'VALIDATION_FAILED',
        message: 'Invalid request',
        requestId,
        details,
      }
    }

    if (code === 'NOT_FOUND') {
      set.status = 404
      return { code: 'NOT_FOUND', message: 'Resource not found', requestId }
    }

    if (code === 'PARSE') {
      set.status = 400
      return { code: 'VALIDATION_FAILED', message: 'Malformed request body', requestId }
    }

    logger.error('http.unhandled', {
      requestId,
      code,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })

    set.status = 500
    return { code: 'INTERNAL_ERROR', message: 'Something went wrong', requestId }
  })
