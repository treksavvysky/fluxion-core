import { prisma } from './prisma';
import { PERSONAL_PRODUCT_SLUG, type Access } from './access';

// The personal-domain fence (FLX-149, LIFE Boundaries brief), shared by the MCP tools and the
// REST routes. For a caller without the personal flag, the LIFE product does not exist.

export const PERSONAL_REFUSAL = `This key may not access the ${PERSONAL_PRODUCT_SLUG} product (personal domain; FLX-149).`;

// The LIFE product's id when this caller must not see it; null when it may, or LIFE doesn't exist.
export async function hiddenProductId(access: Access): Promise<string | null> {
  if (access.personal) return null;
  const p = await prisma.product.findUnique({ where: { slug: PERSONAL_PRODUCT_SLUG }, select: { id: true } });
  return p?.id ?? null;
}
