import { getTransport, transportCount } from '@/lib/mcp-state';
import { resolveIdentity } from '@/lib/api-auth';
import type { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).end();

  // The sessionId is the credential for its own session (FLX-148): an
  // unguessable UUID, handed only to a caller whose key was checked at the SSE
  // handshake, where the identity was bound too. So a POST needs no key, and a
  // key it does send cannot re-attribute the session. A key that is sent must
  // still be valid; 401 is reserved for a missing or wrong key.
  const raw = req.headers['x-api-key'] || req.query.token || req.query['api-key'];
  const providedKey = Array.isArray(raw) ? raw[0] : raw;
  const hasValidKey = resolveIdentity(providedKey).authorized;
  const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : undefined;
  if (!hasValidKey && (providedKey || !sessionId)) {
    return res.status(401).json({ error: 'Unauthorized: Invalid or missing API key' });
  }

  // Route to the per-session transport (FLX-113). Falling back to the sole
  // active session needs a valid key: without one, any made-up sessionId would
  // reach it.
  const transport = getTransport(sessionId, { allowFallback: hasValidKey });

  // An unknown session is "not found", never an auth failure (FLX-146):
  // sessions live in process memory, so every restart strands clients still
  // holding an old endpoint. A 401 would send MCP clients into OAuth
  // discovery; a 404 tells them the session is gone and to re-open the
  // SSE stream.
  if (!transport) {
    if (!sessionId && transportCount() > 1) {
      return res.status(400).json({ error: 'Multiple active SSE sessions; sessionId query parameter is required' });
    }
    return res.status(404).json({
      error: `MCP session not found${sessionId ? `: ${sessionId}` : ''} (expired, or the server restarted). Reconnect the SSE stream at GET /api/mcp for a new session.`,
    });
  }

  try {
    // Determine if body is parsed or needs parsing
    const message = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    await transport.handleMessage(message);
    res.status(202).send('Accepted');
  } catch (error: unknown) {
    res.status(400).send(`Invalid message: ${error instanceof Error ? error.message : String(error)}`);
  }
}
