import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, sessionValid } from '@/lib/session';

// Sends visitors without a session to the login page, new pages included (FLX-153). This is a
// convenience and a second layer: pages and server actions check the session themselves.
export function proxy(req: NextRequest) {
  if (sessionValid(req.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  const login = req.nextUrl.clone();
  const next = req.nextUrl.pathname + req.nextUrl.search;
  login.pathname = '/login';
  login.search = next === '/' ? '' : `?next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(login);
}

// API routes check a key or the session themselves; the login page and static files are public.
export const config = {
  matcher: ['/((?!api/|_next/static/|login$|favicon\\.ico$).*)'],
};
