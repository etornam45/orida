export interface RequestIpServer {
  requestIP(request: Request): { address: string } | null
}

/**
 * Resolves the client IP. Forwarded headers are only trusted when TRUST_PROXY is on,
 * so a direct client cannot spoof its address.
 */
export function getClientIp(
  request: Request,
  server: RequestIpServer | undefined,
  trustProxy: boolean,
): string {
  if (trustProxy) {
    const forwarded = request.headers.get('x-forwarded-for')
    if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown'
    const cf = request.headers.get('cf-connecting-ip')
    if (cf) return cf.trim()
  }

  return server?.requestIP(request)?.address ?? 'unknown'
}
