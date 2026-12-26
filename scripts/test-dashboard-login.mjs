// FLX-153: the dashboard login, end to end.
//
// Run ONLY against a scratch instance (throwaway database) built from this checkout, started with
// the test identities of test-key-tiers.mjs and this password hash ("correct horse battery"):
//   FLUXION_OPERATOR_PASSWORD_HASH=$(printf 'correct horse battery\ncorrect horse battery\n' | node scripts/set-operator-password.mjs | cut -d= -f2)
// Usage: node scripts/test-dashboard-login.mjs [baseUrl]   (default http://localhost:3092)

import { readdirSync, readFileSync } from 'node:fs';

const BASE_URL = process.argv[2] || 'http://localhost:3092';
const PASSWORD = 'correct horse battery';
let failures = 0;
function check(label, condition, detail = '') {
  if (!condition) failures++;
  console.log(`  [${condition ? 'PASS' : 'FAIL'}] ${label}${condition || !detail ? '' : ` — ${detail}`}`);
}
const get = (path, headers = {}) => fetch(`${BASE_URL}${path}`, { headers, redirect: 'manual' });
const login = (password, next = '/', headers = {}) => fetch(`${BASE_URL}/api/login`, {
  method: 'POST', body: new URLSearchParams({ password, next }), headers, redirect: 'manual',
});
const pathOf = (res) => { const l = res.headers.get('location'); return l && new URL(l, BASE_URL).pathname + new URL(l, BASE_URL).search; };

console.log('1. Signing in');
const signedIn = await login(PASSWORD, '/products?new=true');
const setCookie = signedIn.headers.get('set-cookie') ?? '';
if (!setCookie) { console.error('The test password was refused: this is not the scratch instance.'); process.exit(1); }
const cookie = setCookie.split(';')[0];
check('the password signs in and returns to the page', signedIn.status === 303 && pathOf(signedIn) === '/products?new=true');
check('cookie is HttpOnly, SameSite=Lax and lasts 180 days', /HttpOnly/.test(setCookie) && /SameSite=Lax/.test(setCookie) && /Max-Age=15552000/.test(setCookie), setCookie);
check('cookie is Secure behind HTTPS only', !/Secure/.test(setCookie) && /Secure/.test((await login(PASSWORD, '/', { 'x-forwarded-proto': 'https' })).headers.get('set-cookie') ?? ''));
for (const bad of ['wrong password', '']) {
  const res = await login(bad);
  check(`"${bad}" is refused without a cookie`, pathOf(res)?.startsWith('/login?error=wrong') && !res.headers.get('set-cookie'));
}
for (const next of ['//evil.example', 'https://evil.example', '/\\evil.example', '/\t/evil.example', '/.//evil.example', 'javascript:alert(1)']) {
  check(`next=${JSON.stringify(next)} stays on this site`, (await login(PASSWORD, next)).headers.get('location') === '/');
}
const burst = await Promise.all(Array.from({ length: 12 }, () => login('guess')));
check('a burst of guesses is turned away', burst.some((r) => pathOf(r)?.startsWith('/login?error=busy')) && burst.every((r) => !r.headers.get('set-cookie')));

console.log('\n2. Pages');
// readdirSync, not globSync: the production image runs Node 20.
const pageFiles = readdirSync('src/app', { recursive: true }).map((f) => `src/app/${f}`).filter((f) => f.endsWith('/page.tsx'));
const pages = pageFiles.map((f) => f.replace(/^src\/app/, '').replace(/\/?page\.tsx$/, '').replace('[slug]', 'LIFE') || '/').filter((p) => p !== '/login');
const [expiry, signature] = cookie.split('=')[1].split('.');
const forged = { none: '', unsigned: `fluxion_session=${expiry}`, extended: `fluxion_session=${Number(expiry) + 1}.${signature}`, zeros: `fluxion_session=${expiry}.${'0'.repeat(64)}` };
for (const page of pages) {
  const refused = await Promise.all(Object.values(forged).map((c) => get(page, c ? { cookie: c } : {})));
  const status = (await get(page, { cookie })).status;
  check(`${page} needs a login`, refused.every((r) => r.status === 307 && pathOf(r).startsWith('/login')) && [200, 404].includes(status), `signed in: ${status}`);
}
const shell = await (await get('/login')).text();
check('the login page has no dashboard shell', !shell.includes('Fluxion Workspace') && shell.includes('type="password"'));
check('a prefetch-style request is refused too', (await get('/', { RSC: '1', 'Next-Router-Prefetch': '1' })).status === 307);

console.log('\n3. Server actions, called directly');
const manifest = JSON.parse(readFileSync('.next/server/server-reference-manifest.json', 'utf8'));
const actions = Object.entries(manifest.node);
const act = async (id, path, headers = {}) => {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST', headers: { 'Next-Action': id, 'Content-Type': 'text/plain;charset=UTF-8', Accept: 'text/x-component', ...headers }, body: '[]', redirect: 'manual',
  });
  const toLogin = (pathOf(res) ?? res.headers.get('x-action-redirect') ?? '').startsWith('/login');
  // From another page, Next.js forwards the action internally; when the proxy stops that, it answers {}.
  return { status: res.status, body: await res.text(), toLogin };
};
const pageOf = (entry) => Object.keys(entry.workers)[0].replace(/^app/, '').replace(/\/page$/, '').replace('[slug]', 'LIFE') || '/';
const open = [];
let own = 0;
for (const [id, entry] of actions) {
  // Actions written inside a page carry encrypted arguments, so an empty call fails before their code runs.
  const inline = (entry.exportedName ?? '').startsWith('$$');
  for (const path of ['/login', pageOf(entry)]) {
    const res = await act(id, path);
    if (res.toLogin && res.status !== 307) own++;
    if (!res.toLogin && res.body !== '{}' && !(inline && /^1:E\{/m.test(res.body))) open.push(`${entry.exportedName} at ${path}: HTTP ${res.status}`);
  }
}
check(`all ${actions.length} actions refuse a caller without a login`, actions.length > 10 && open.length === 0, open.join(', '));
// The proxy normally answers first. Build once without src/proxy.ts to see each action's own check.
console.log(`  info: ${own} refusals came from an action's own check`);
const probe = actions.find(([, e]) => e.exportedName === 'getIssues');
const asOperator = probe && await act(probe[0], '/login', { cookie });
check('an action returns data with a login', !!asOperator && asOperator.body.includes('"identifier"'));

console.log('\n4. Search');
const search = (headers = {}) => get('/api/search?q=life', headers);
check('no key or login: 401', (await search()).status === 401);
check('forged cookie: 401', (await search({ cookie: forged.zeros })).status === 401);
const asPerson = await (await search({ cookie })).json();
const asReader = await (await search({ 'x-api-key': 'k-reader' })).json();
const asGateway = await (await search({ 'x-api-key': 'k-gw' })).json();
const hasLife = (r) => r.issues.some((i) => i.identifier.startsWith('LIFE-'));
check('the login finds LIFE issues', hasLife(asPerson), 'run test-key-tiers.mjs first to create one');
check('a key without personal access does not', !hasLife(asReader));
check('a key with personal access does', hasLife(asGateway));

console.log('\n5. Agents and monitors');
check('health stays open', (await get('/api/health')).status === 200);
check('a login is not an API key', (await get('/api/products', { cookie })).status === 401);
check('an API key is not a login', (await get('/', { 'x-api-key': 'k-full' })).status === 307);

console.log('\n6. Signing out');
const out = await fetch(`${BASE_URL}/api/logout`, { method: 'POST', headers: { cookie }, redirect: 'manual' });
check('sign out clears the cookie', out.status === 303 && /fluxion_session=;.*Max-Age=0/.test(out.headers.get('set-cookie') ?? ''));

console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}`);
process.exit(failures === 0 ? 0 : 1);
