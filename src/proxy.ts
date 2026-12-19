import { NextResponse, type NextRequest } from 'next/server';
import { FIRST_TOUCH_COOKIE, FIRST_TOUCH_MAX_AGE, parseFirstTouch } from './lib/first-touch';

/**
 * Save where a visitor first came from (campaign parameters, invite code and
 * referring site only; no identifiers), once, on their first page view.
 * Authorisation stays inside route handlers, not here.
 */
export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  if (request.method !== 'GET' || request.cookies.has(FIRST_TOUCH_COOKIE)) return response;
  // Files (images, icons, robots.txt) are not landings.
  if (/\.[a-z0-9]+$/i.test(request.nextUrl.pathname)) return response;
  if (request.headers.get('purpose') === 'prefetch' || request.headers.get('next-router-prefetch')) return response;

  const ft = parseFirstTouch(request.nextUrl, request.headers.get('referer'), new Date());
  // Next encodes the value itself; readFirstTouch decodes it once.
  response.cookies.set(FIRST_TOUCH_COOKIE, JSON.stringify(ft), {
    maxAge: FIRST_TOUCH_MAX_AGE,
    httpOnly: true,
    sameSite: 'lax',
    secure: request.nextUrl.protocol === 'https:',
    path: '/',
  });
  return response;
}

export const config = {
  // Pages only: skip API routes and Next internals. File paths are skipped above.
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
