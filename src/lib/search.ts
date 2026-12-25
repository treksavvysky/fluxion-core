import { prisma } from '@/lib/prisma';
import { hiddenProductId } from '@/lib/personal';
import type { Access } from '@/lib/access';

// Multi-index workspace search across Issues, Documents, and Change Control
// logs. Not fenced: use searchFor for callers with an API key.
export async function multiIndexSearch(query: string, take = 5) {
  if (!query.trim()) {
    return { issues: [], documents: [], changeLogs: [] };
  }

  const issues = await prisma.issue.findMany({
    where: {
      OR: [
        { title: { contains: query, mode: 'insensitive' } },
        { description: { contains: query, mode: 'insensitive' } },
        { identifier: { contains: query, mode: 'insensitive' } }
      ]
    },
    take,
    select: {
      id: true,
      identifier: true,
      title: true,
    }
  });

  const documents = await prisma.document.findMany({
    where: {
      OR: [
        { title: { contains: query, mode: 'insensitive' } },
        { content: { contains: query, mode: 'insensitive' } },
        { category: { contains: query, mode: 'insensitive' } }
      ]
    },
    take,
    select: {
      id: true,
      title: true,
      slug: true,
      category: true,
    }
  });

  const changeLogs = await prisma.changeLog.findMany({
    where: {
      OR: [
        { type: { contains: query, mode: 'insensitive' } },
        { description: { contains: query, mode: 'insensitive' } },
        { reason: { contains: query, mode: 'insensitive' } }
      ]
    },
    take,
    select: {
      id: true,
      type: true,
      description: true,
    }
  });

  return { issues, documents, changeLogs };
}

// The same search as one API key may see it, without LIFE unless the key has the personal flag.
export async function searchFor(access: Access, query: string, take = 5) {
  const results = await multiIndexSearch(query, take);
  const hidden = await hiddenProductId(access);
  if (hidden) {
    const [issues, documents, changeLogs] = await Promise.all([
      prisma.issue.findMany({ where: { id: { in: results.issues.map(i => i.id) }, productId: hidden }, select: { id: true } }),
      prisma.document.findMany({ where: { id: { in: results.documents.map(d => d.id) }, productId: hidden }, select: { id: true } }),
      prisma.changeLog.findMany({
        where: { id: { in: results.changeLogs.map(c => c.id) }, OR: [{ productId: hidden }, { issue: { productId: hidden } }] },
        select: { id: true },
      }),
    ]);
    const drop = new Set([...issues, ...documents, ...changeLogs].map(r => r.id));
    results.issues = results.issues.filter(i => !drop.has(i.id));
    results.documents = results.documents.filter(d => !drop.has(d.id));
    results.changeLogs = results.changeLogs.filter(c => !drop.has(c.id));
  }
  return results;
}
