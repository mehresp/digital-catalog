/**
 * Extracts client IP safely. Proxy headers are ignored unless TRUST_PROXY is explicitly enabled.
 */
export function extractClientIp(headers: Headers, trustProxy: boolean): string {
  if (!trustProxy) {
    return 'direct';
  }

  const forwardedFor = headers.get('x-forwarded-for');
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim();
    if (first) {
      return first.slice(0, 64);
    }
  }

  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) {
    return realIp.slice(0, 64);
  }

  return 'unknown';
}
