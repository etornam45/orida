import { createHash, createHmac } from 'node:crypto'
import { env } from '../config/env'

function rfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  )
}

function encodeKey(key: string): string {
  return key.split('/').map(rfc3986).join('/')
}

function hmac(key: string | Buffer, value: string): Buffer {
  return createHmac('sha256', key).update(value).digest()
}

export interface PresignedUpload {
  uploadUrl: string
  storageKey: string
  expiresAt: string
  headers: Record<string, string>
}

function presign(
  method: 'GET' | 'PUT',
  storageKey: string,
  reachableHost?: string,
): { url: string; expiresAt: string } {
  const endpoint = new URL(env.S3_ENDPOINT)
  const hostname =
    reachableHost &&
    (endpoint.hostname === 'localhost' || endpoint.hostname === '127.0.0.1') &&
    reachableHost !== 'localhost' &&
    reachableHost !== '127.0.0.1'
      ? reachableHost
      : endpoint.hostname
  const endpointHost = endpoint.port ? `${hostname}:${endpoint.port}` : hostname
  const pathStyle = env.S3_FORCE_PATH_STYLE
  const host = pathStyle ? endpointHost : `${env.S3_BUCKET}.${endpointHost}`
  const path = pathStyle
    ? `/${env.S3_BUCKET}/${encodeKey(storageKey)}`
    : `/${encodeKey(storageKey)}`

  const now = new Date()
  const amzDate = `${now.toISOString().replace(/[-:]/g, '').split('.')[0]}Z`
  const dateStamp = amzDate.slice(0, 8)
  const scope = `${dateStamp}/${env.S3_REGION}/s3/aws4_request`

  const params: [string, string][] = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${env.S3_ACCESS_KEY}/${scope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', String(env.S3_PRESIGN_TTL_SECONDS)],
    ['X-Amz-SignedHeaders', 'host'],
  ]
  params.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  const canonicalQuery = params.map(([key, value]) => `${rfc3986(key)}=${rfc3986(value)}`).join('&')

  const canonicalRequest = [
    method,
    path,
    canonicalQuery,
    `host:${host}`,
    '',
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n')

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    scope,
    createHash('sha256').update(canonicalRequest).digest('hex'),
  ].join('\n')

  const signingKey = hmac(
    hmac(hmac(hmac(`AWS4${env.S3_SECRET_KEY}`, dateStamp), env.S3_REGION), 's3'),
    'aws4_request',
  )
  const signature = createHmac('sha256', signingKey).update(stringToSign).digest('hex')

  const origin = `${endpoint.protocol}//${host}`
  return {
    url: `${origin}${path}?${canonicalQuery}&X-Amz-Signature=${signature}`,
    expiresAt: new Date(now.getTime() + env.S3_PRESIGN_TTL_SECONDS * 1000).toISOString(),
  }
}

export function presignPut(
  storageKey: string,
  contentType: string,
  reachableHost?: string,
): PresignedUpload {
  const signed = presign('PUT', storageKey, reachableHost)
  return {
    uploadUrl: signed.url,
    storageKey,
    expiresAt: signed.expiresAt,
    headers: { 'content-type': contentType },
  }
}

/** Short-lived read URL for an object that is not publicly readable. */
export function presignGet(storageKey: string): { url: string; expiresAt: string } {
  return presign('GET', storageKey)
}

export function publicUrl(storageKey: string): string {
  const base = env.S3_PUBLIC_BASE_URL ?? `${env.S3_ENDPOINT.replace(/\/$/, '')}/${env.S3_BUCKET}`
  return `${base.replace(/\/$/, '')}/${encodeKey(storageKey)}`
}
