import { createHmac, scrypt, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

// Dashboard login (FLX-153): one operator password and a long-lived cookie.
//
// FLUXION_OPERATOR_PASSWORD_HASH holds `scrypt:<salt>:<hash>` in hex, made by
// scripts/set-operator-password.mjs. The cookie is `<expiry>.<signature>`, signed with a key
// derived from that value, so setting the password again signs every browser out.
// Fails closed: without a valid hash nobody can sign in and no cookie is accepted.
//
// Agents don't use this: they keep their API keys (api-auth.ts).

export const SESSION_COOKIE = 'fluxion_session';
export const SESSION_SECONDS = 180 * 24 * 60 * 60;

function configuredHash(): { salt: Buffer; hash: Buffer; raw: string } | null {
  const raw = process.env.FLUXION_OPERATOR_PASSWORD_HASH?.trim() ?? '';
  const match = /^scrypt:([0-9a-f]{32}):([0-9a-f]{128})$/.exec(raw);
  return match ? { salt: Buffer.from(match[1], 'hex'), hash: Buffer.from(match[2], 'hex'), raw } : null;
}

export function loginConfigured(): boolean {
  return configuredHash() !== null;
}

export async function passwordMatches(password: string): Promise<boolean> {
  const configured = configuredHash();
  if (!configured) return false;
  const given = await new Promise<Buffer>((resolve, reject) =>
    scrypt(password, configured.salt, configured.hash.length, (err, key) => (err ? reject(err) : resolve(key)))
  );
  return timingSafeEqual(given, configured.hash);
}

function sign(expiry: string): Buffer | null {
  const configured = configuredHash();
  return configured && createHmac('sha256', configured.raw).update(`fluxion-session:${expiry}`).digest();
}

export function newSession(now = Date.now()): string {
  const expiry = String(now + SESSION_SECONDS * 1000);
  const signature = sign(expiry);
  if (!signature) throw new Error('FLUXION_OPERATOR_PASSWORD_HASH is not configured');
  return `${expiry}.${signature.toString('hex')}`;
}

export function sessionValid(cookie: string | undefined, now = Date.now()): boolean {
  const match = /^(\d{1,16})\.([0-9a-f]{64})$/.exec(cookie ?? '');
  const expected = match && sign(match[1]);
  return !!expected && timingSafeEqual(Buffer.from(match![2], 'hex'), expected) && Number(match![1]) > now;
}

export async function isOperator(): Promise<boolean> {
  return sessionValid((await cookies()).get(SESSION_COOKIE)?.value);
}

// First line of every dashboard page and server action. A server action is its own entry point:
// neither the proxy nor the page's check covers it.
export async function requireOperator(): Promise<void> {
  if (!(await isOperator())) redirect('/login');
}

// Where to go after signing in: a path on this site, or the front page.
export function safePath(next: unknown): string {
  if (typeof next !== 'string' || !next.startsWith('/')) return '/';
  try {
    const url = new URL(next, 'http://fluxion.invalid');
    const path = url.pathname + url.search;
    return url.host === 'fluxion.invalid' && !path.startsWith('//') ? path : '/';
  } catch {
    return '/';
  }
}
