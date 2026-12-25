'use server';

import { requireOperator } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { computeProductMetrics } from '@/lib/metrics';
import * as store from '@/lib/product-store';

export async function getProducts() {
  await requireOperator();
  return store.getProducts();
}

export async function createProduct(data: { name: string; slug: string; description?: string }) {
  await requireOperator();
  return store.createProduct(data);
}

export async function archiveProduct(id: string) {
  await requireOperator();
  return store.updateProductLifecycle(id, 'Archived');
}

export async function unarchiveProduct(id: string) {
  await requireOperator();
  return store.updateProductLifecycle(id, 'Active');
}

export async function updateProductLifecycle(id: string, status: string) {
  await requireOperator();
  return store.updateProductLifecycle(id, status);
}

export async function getProductBySlug(slug: string) {
  await requireOperator();
  return prisma.product.findUnique({
    where: { slug: slug.toUpperCase().trim() },
    include: {
      projects: { orderBy: { createdAt: 'desc' } },
      roadmaps: { include: { issues: { select: { status: true } } }, orderBy: { createdAt: 'desc' } },
      issues: { orderBy: { createdAt: 'desc' }, select: { id: true, identifier: true, title: true, status: true, priority: true } },
      documents: { select: { slug: true, title: true, docType: true, updatedAt: true }, orderBy: { updatedAt: 'desc' } },
      changeLogs: { orderBy: { createdAt: 'desc' }, take: 8 },
      repositories: { include: { repository: true } },
      _count: { select: { projects: true, repos: true, issues: true } }
    }
  });
}

export async function getProductMetrics(productId: string) {
  await requireOperator();
  return computeProductMetrics(productId);
}

export async function linkProductToRepository(productId: string, repositoryId: string, pathFilter?: string) {
  await requireOperator();
  const link = await prisma.productRepository.upsert({
    where: {
      productId_repositoryId: { productId, repositoryId }
    },
    update: {
      pathFilter: pathFilter || null
    },
    create: {
      productId,
      repositoryId,
      pathFilter: pathFilter || null
    }
  });

  revalidatePath('/products');
  revalidatePath('/repositories');
  return link;
}

export async function unlinkProductFromRepository(productId: string, repositoryId: string) {
  await requireOperator();
  const link = await prisma.productRepository.delete({
    where: {
      productId_repositoryId: { productId, repositoryId }
    }
  });

  revalidatePath('/products');
  revalidatePath('/repositories');
  return link;
}

export async function getProductRepositories(productId: string) {
  await requireOperator();
  return prisma.productRepository.findMany({
    where: { productId },
    include: {
      repository: true
    }
  });
}

export async function getCyclesWithProductMetrics(productId: string | null) {
  await requireOperator();
  const cycles = await prisma.cycle.findMany({
    orderBy: { startDate: 'desc' },
    include: {
      issues: {
        where: productId && productId !== 'all' ? { productId } : undefined,
        select: { id: true, status: true, priority: true }
      }
    }
  });

  return cycles.map(cycle => {
    const totalIssues = cycle.issues.length;
    const completedIssues = cycle.issues.filter(i => i.status === 'Done').length;
    const completionRate = totalIssues > 0 ? Math.round((completedIssues / totalIssues) * 100) : 0;
    
    // Sprint velocity: High=3pts, Medium=2pts, Low=1pt
    const velocity = cycle.issues
      .filter(i => i.status === 'Done')
      .reduce((sum, i) => {
        if (i.priority === 'High') return sum + 3;
        if (i.priority === 'Medium') return sum + 2;
        return sum + 1;
      }, 0);

    const totalPoints = cycle.issues
      .reduce((sum, i) => {
        if (i.priority === 'High') return sum + 3;
        if (i.priority === 'Medium') return sum + 2;
        return sum + 1;
      }, 0);

    return {
      id: cycle.id,
      slug: cycle.slug,
      name: cycle.name,
      goal: cycle.goal,
      startDate: cycle.startDate,
      endDate: cycle.endDate,
      status: cycle.status,
      totalIssues,
      completedIssues,
      completionRate,
      velocity,
      totalPoints
    };
  });
}
