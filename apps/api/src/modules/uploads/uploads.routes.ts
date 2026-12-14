import { ApiError } from '@orida/shared'
import { Elysia, t } from 'elysia'
import { env } from '../../config/env'
import { presignPut } from '../../lib/s3'
import { newId } from '../../lib/tokens'
import { auth } from '../../plugins/auth'

const KINDS = ['pickup', 'dropoff', 'document', 'avatar', 'dispute'] as const
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

function extension(contentType: string): string {
  if (contentType === 'image/png') return 'png'
  if (contentType === 'image/webp') return 'webp'
  if (contentType === 'image/jpeg') return 'jpg'
  if (contentType === 'application/pdf') return 'pdf'
  throw ApiError.validation('Unsupported content type')
}

export const uploadRoutes = new Elysia({ prefix: '/uploads', detail: { tags: ['Uploads'] } })
  .use(auth)
  .post(
    '/presign',
    ({ user, body, request }) => {
      const isDocument = body.kind === 'document' || body.kind === 'dispute'
      if (!isDocument && !(IMAGE_TYPES as readonly string[]).includes(body.contentType)) {
        throw ApiError.validation('Only JPEG, PNG or WebP images are supported')
      }
      if (
        isDocument &&
        body.contentType !== 'application/pdf' &&
        !(IMAGE_TYPES as readonly string[]).includes(body.contentType)
      ) {
        throw ApiError.validation('Only PDF or image documents are supported')
      }

      const storageKey = `uploads/${body.kind}/${user.id}/${newId()}.${extension(body.contentType)}`
      return {
        ...presignPut(storageKey, body.contentType, request.headers.get('host')?.split(':')[0]),
        maxBytes: env.MAX_UPLOAD_BYTES,
      }
    },
    {
      auth: true,
      detail: { summary: 'Create a presigned upload URL' },
      body: t.Object({
        kind: t.Union(KINDS.map((kind) => t.Literal(kind))),
        contentType: t.String({ minLength: 5, maxLength: 100 }),
      }),
    },
  )
