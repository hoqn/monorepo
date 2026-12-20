/** 받는 출처: GitHub Pages와 로컬 개발(localhost·127.0.0.1 아무 포트). 더 필요하면 EXTRA_ORIGINS(쉼표 구분) */
export const PAGES_ORIGIN = 'https://hoqn.github.io';
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;

export function isAllowedOrigin(origin: string, extra = ''): boolean {
  if (origin === PAGES_ORIGIN || LOCAL_ORIGIN.test(origin)) return true;
  return extra
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '')
    .includes(origin);
}

export function corsHeaders(origin: string | null, extra?: string): Record<string, string> {
  if (origin === null || !isAllowedOrigin(origin, extra)) return { Vary: 'Origin' };
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}
