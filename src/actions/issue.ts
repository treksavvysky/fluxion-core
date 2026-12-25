'use server';

import { requireOperator } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createNamespacedIssue, assertAllowedTransition } from '@/lib/issues';

export async function getIssues(filter?: { productSlug?: string }) {
  await requireOperator();
  return prisma.issue.findMany({
    where: filter?.productSlug ? { product: { slug: filter.productSlug } } : undefined,
    orderBy: { createdAt: 'desc' },
    include: {
      product: { select: { name: true } },
      project: { select: { name: true } },
      repo: { select: { name: true } }
    }
  });
}

export async function getIssueById(id: string) {
  await requireOperator();
  return prisma.issue.findUnique({
    where: { id },
    include: {
      product: { select: { name: true } },
      project: { select: { name: true } },
      repo: { select: { name: true } },
      parent: { select: { id: true, identifier: true, title: true } },
      children: { select: { id: true, identifier: true, title: true, status: true }, orderBy: { identifier: 'asc' } }
    }
  });
}

export async function createIssue(formData: FormData) {
  await requireOperator();
  const title = formData.get('title') as string;
  const description = formData.get('description') as string;
  const priority = formData.get('priority') as string || 'Medium';
  const productId = (formData.get('productId') as string) || 'none';
  const projectId = (formData.get('projectId') as string) || 'none';
  const repoId = (formData.get('repoId') as string) || 'none';

  if (!title) return; // Basic validation handling

  await createNamespacedIssue({
    title,
    description,
    priority,
    status: 'Todo',
    context: (formData.get('context') as string) || null,
    acceptanceCriteria: (formData.get('acceptanceCriteria') as string) || null,
    technicalIntent: (formData.get('technicalIntent') as string) || null,
    productId: productId === 'none' ? null : productId,
    projectId: projectId === 'none' ? null : projectId,
    repoId: repoId === 'none' ? null : repoId,
  });

  revalidatePath('/');
  redirect('/'); // Close modal by ripping query param via redirect
}

export async function updateIssueStatus(id: string, newStatus: string) {
  await requireOperator();
  const issue = await prisma.issue.findUnique({ where: { id } });
  if (!issue) throw new Error('Issue not found');
  await assertAllowedTransition(prisma, issue, newStatus);

  await prisma.issue.update({
    where: { id },
    data: { status: newStatus },
  });

  revalidatePath('/');
}

export async function assignIssueDetails(
  issueId: string,
  data: { productId?: string | null; projectId?: string | null; repoId?: string | null }
) {
  await requireOperator();
  const updateData: Prisma.IssueUncheckedUpdateInput = {};
  if (data.productId !== undefined) {
    updateData.productId = data.productId === 'none' ? null : data.productId;
  }
  if (data.projectId !== undefined) {
    updateData.projectId = data.projectId === 'none' ? null : data.projectId;
  }
  if (data.repoId !== undefined) {
    updateData.repoId = data.repoId === 'none' ? null : data.repoId;
  }

  const updated = await prisma.issue.update({
    where: { id: issueId },
    data: updateData,
  });
  
  revalidatePath('/');
  return updated;
}

