// Product reads and writes shared by the dashboard's server actions and the REST routes. Callers
// check access first: the operator session (session.ts) or an API key (api-auth.ts).
import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { assertValidProductTransition, updateProductDetails, type ProductDetailUpdates } from '@/lib/products';

export async function getProducts() {
  return prisma.product.findMany({
    orderBy: { name: 'asc' },
    include: {
      _count: { select: { projects: true, repos: true, issues: true } }
    }
  });
}

export async function getProductById(id: string) {
  return prisma.product.findUnique({
    where: { id },
    include: {
      _count: { select: { projects: true, repos: true, issues: true } }
    }
  });
}

export async function createProduct(data: { name: string; slug: string; description?: string }) {
  if (!data.name || !data.slug) {
    throw new Error('Name and Slug are required');
  }

  // Enforce uppercase and clean slug format
  const slug = data.slug.toUpperCase().trim().replace(/[^A-Z0-9]+/g, '-');
  if (slug.length < 2 || slug.length > 10) {
    throw new Error('Slug must be between 2 and 10 alphanumeric characters');
  }

  // Verify unique namespacing
  const existing = await prisma.product.findUnique({
    where: { slug }
  });
  if (existing) {
    throw new Error(`Product slug "${slug}" already exists`);
  }

  const product = await prisma.product.create({
    data: {
      name: data.name,
      slug,
      description: data.description || null,
      status: 'Active'
    }
  });

  revalidatePath('/products');
  return product;
}

export async function updateProduct(id: string, data: ProductDetailUpdates) {
  const { updated } = await updateProductDetails(id, data);
  revalidatePath('/products');
  revalidatePath(`/products/${updated.slug}`);
  return updated;
}

// Lifecycle transitions (FLX-120): Concept/Active/Maintenance/Sunset/Archived,
// validated against the shared transition graph in src/lib/products.ts.
export async function updateProductLifecycle(id: string, status: string) {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    throw new Error('Product not found');
  }
  assertValidProductTransition(existing.status, status);

  const product = await prisma.product.update({
    where: { id },
    data: { status }
  });

  revalidatePath('/products');
  revalidatePath(`/products/${product.slug}`);
  return product;
}
