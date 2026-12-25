// FLX-148: no API key in the advertised messages URL, and what a message POST
// may do with and without one. Uses no tool that reads the database.
// Usage: node --env-file=.env scripts/test-mcp-session-auth.mjs [baseUrl]
// Run it where no other SSE session is live: the healing check needs exactly one.

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';

const BASE_URL = process.argv[2] || 'http://localhost:3002';
const API_KEY = process.env.FLUXION_API_KEY;
if (!API_KEY) {
  console.error('FLUXION_API_KEY must be set');
  process.exit(1);
}

let failures = 0;
function check(label, condition, detail = '') {
  if (!condition) failures++;
  console.log(`  [${condition ? 'PASS' : 'FAIL'}] ${label}${condition || !detail ? '' : ` — ${detail}`}`);
}

async function openStream(url, headers = {}) {
  const abort = new AbortController();
  const res = await fetch(url, { headers, signal: abort.signal });
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  while (!/data: .*\n/.test(text)) {
    const { value, done } = await reader.read();
    if (done) throw new Error(`stream ended: ${res.status} ${text}`);
    text += decoder.decode(value, { stream: true });
  }
  return { endpoint: text.match(/data: (.*)\n/)[1].trim(), close: () => abort.abort() };
}

async function post(query, headers = {}) {
  const res = await fetch(`${BASE_URL}/api/mcp/messages${query}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
  });
  await res.text();
  return res.status;
}

const UNKNOWN = '?sessionId=00000000-dead-beef-0000-000000000000';
const good = { 'x-api-key': API_KEY };
const bad = { 'x-api-key': 'wrong' };
const expectStatus = async (label, want, query, headers) => {
  const got = await post(query, headers);
  check(`${label}: ${want}`, got === want, `got ${got}`);
};

console.log('1. No live session');
await expectStatus('unknown session, valid key', 404, UNKNOWN, good);
await expectStatus('unknown session, no key', 404, UNKNOWN);

console.log('\n2. One live session');
const stream = await openStream(`${BASE_URL}/api/mcp`, good);
check('advertised endpoint is only a session id', /^\/api\/mcp\/messages\?sessionId=[0-9a-f-]{36}$/.test(stream.endpoint));
const session = stream.endpoint.slice(stream.endpoint.indexOf('?'));
await expectStatus('its session id, no key', 202, session);
await expectStatus('its session id, valid key', 202, session, good);
await expectStatus('its session id, wrong key', 401, session, bad);
await expectStatus('unknown session, no key, is not healed', 404, UNKNOWN);
await expectStatus('unknown session, valid key, is healed', 202, UNKNOWN, good);
await expectStatus('unknown session, wrong key', 401, UNKNOWN, bad);
await expectStatus('no session id, no key', 401, '');
stream.close();

console.log('\n3. SDK clients');
for (const [label, url, headers] of [
  ['key in a header', '/api/mcp', good],
  ['key in the handshake URL', `/api/mcp?token=${API_KEY}`, {}],
]) {
  const client = new Client({ name: 'flx-148', version: '1.0.0' });
  await client.connect(new SSEClientTransport(new URL(BASE_URL + url), { requestInit: { headers } }));
  check(`${label}: lists tools`, (await client.listTools()).tools.length > 0);
  await client.close();
}

console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
