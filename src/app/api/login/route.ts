import { SESSION_COOKIE, SESSION_SECONDS, newSession, passwordMatches, safePath } from '@/lib/session';

// Guessing is slowed for everyone at once: a wrong password holds its slot for a second, and
// there are only a few slots. Client addresses are hidden by Docker, so limits per address
// wouldn't work.
const SLOTS = 3;
const WRONG_PASSWORD_DELAY_MS = 1000;
let busy = 0;

function goTo(location: string, cookie?: string): Response {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store' });
  if (cookie) headers.set('Set-Cookie', cookie);
  return new Response(null, { status: 303, headers });
}

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const password = form?.get('password');
  const next = safePath(form?.get('next'));
  const retry = (error: string) => goTo(`/login?error=${error}&next=${encodeURIComponent(next)}`);

  if (typeof password !== 'string' || !password || password.length > 1024) return retry('wrong');
  if (busy >= SLOTS) return retry('busy');
  busy++;
  try {
    if (!(await passwordMatches(password))) {
      console.warn('[auth] Dashboard login refused: wrong password');
      await new Promise((resolve) => setTimeout(resolve, WRONG_PASSWORD_DELAY_MS));
      return retry('wrong');
    }
  } finally {
    busy--;
  }
  // Fluxion is served over plain HTTP inside the tailnet, where a Secure cookie would be dropped.
  const secure = req.headers.get('x-forwarded-proto') === 'https' ? '; Secure' : '';
  return goTo(next, `${SESSION_COOKIE}=${newSession()}; Path=/; Max-Age=${SESSION_SECONDS}; HttpOnly; SameSite=Lax${secure}`);
}
