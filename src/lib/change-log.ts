import { createHash } from 'node:crypto';
import type { ChangeLog } from '@prisma/client';
import { prisma } from './prisma';

type Entry = Omit<ChangeLog, 'id' | 'createdAt' | 'updatedAt'>;

// Use the existing string primary key to arbitrate concurrent inserts. A
// retry must never rewrite who approved an event, its contents or its time.
export async function appendChangeLog(entry: Entry, requestKey: unknown, identity?: string) {
  if (requestKey === undefined) return prisma.changeLog.create({ data: entry });
  if (typeof requestKey !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(requestKey)) {
    throw new Error('Invalid requestKey. Use 1–128 letters, digits, dots, underscores, colons or hyphens, starting with a letter or digit.');
  }

  // A legacy caller's self-reported name cannot take an agent's receipt.
  // A suffix on implementedBy is attribution, never a new agent identity.
  const scope = identity ? ['agent', identity] : ['shared', entry.implementedBy];
  const digest = createHash('sha256').update(JSON.stringify([...scope, requestKey])).digest('hex');
  const id = `log_v1_${digest}`;
  await prisma.changeLog.createMany({ data: [{ id, ...entry }], skipDuplicates: true });
  const stored = await prisma.changeLog.findUniqueOrThrow({ where: { id } });
  if ((Object.keys(entry) as (keyof Entry)[]).some(field => stored[field] !== entry[field])) {
    throw new Error('This requestKey was already used for a different change log. Retry the original request or reconcile the event.');
  }
  return stored;
}
