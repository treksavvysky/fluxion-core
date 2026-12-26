// Fixtures the end-to-end suites expect to find, for the throwaway database of ci-e2e.sh only.
// test-mcp-tools.mjs section 9 hydrates FLX-121 under the FLX-102 epic; test-trail-sync.mjs
// needs the TRAIL-SYNC product.
import { PrismaClient } from '@prisma/client';

if (!/scratch/.test(process.env.DATABASE_URL ?? '')) {
  console.error('ci-seed.mjs writes fixtures: DATABASE_URL must name a scratch database');
  process.exit(1);
}
const prisma = new PrismaClient();

const flx = await prisma.product.create({ data: { slug: 'FLX', name: 'Fluxion' } });
await prisma.product.create({ data: { slug: 'TRAIL-SYNC', name: 'Trail Sync' } });
for (const [docType, content] of [['Vision', 'Issues are executable contracts.'], ['Boundaries', 'Not a CI system.']]) {
  await prisma.document.create({
    data: { title: `FLX ${docType}`, slug: `ci-flx-${docType.toLowerCase()}`, content, docType, productId: flx.id },
  });
}
const repo = await prisma.repository.create({ data: { name: 'fluxion-core' } });
await prisma.productRepository.create({ data: { productId: flx.id, repositoryId: repo.id } });
const epic = await prisma.issue.create({ data: { identifier: 'FLX-102', title: 'CI epic', productId: flx.id } });
await prisma.issue.create({ data: { identifier: 'FLX-121', title: 'CI hydrator fixture', productId: flx.id, parentId: epic.id } });
await prisma.$disconnect();
