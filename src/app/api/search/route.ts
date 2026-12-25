import { NextResponse } from 'next/server';
import { restAccess } from '@/lib/api-auth';
import { multiIndexSearch, searchFor } from '@/lib/search';
import { isOperator } from '@/lib/session';

// The command palette calls this with the dashboard's session cookie; agents use an API key.
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get('q') || '';

    if (await isOperator()) return NextResponse.json(await multiIndexSearch(query, 5));

    const access = restAccess(req);
    if (access instanceof Response) return access;
    return NextResponse.json(await searchFor(access, query, 5));
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[SearchAPI] Error performing multi-index search:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
