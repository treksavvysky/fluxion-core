'use server';

import { requireOperator } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export async function getRules() {
  await requireOperator();
  const count = await prisma.automationRule.count();
  if (count === 0) {
    await seedRules();
  }

  return prisma.automationRule.findMany({
    orderBy: { createdAt: 'desc' },
  });
}

export async function createRule(data: {
  name: string;
  trigger: string;
  condition?: string;
  action: string;
}) {
  await requireOperator();
  const rule = await prisma.automationRule.create({
    data: {
      name: data.name,
      trigger: data.trigger,
      condition: data.condition || null,
      action: data.action,
    },
  });
  revalidatePath('/automations');
  return rule;
}

export async function submitRule(formData: FormData) {
  await requireOperator();
  const name = formData.get('name') as string;
  const trigger = formData.get('trigger') as string;
  const condition = formData.get('condition') as string || '';
  const action = formData.get('action') as string;

  if (!name || !trigger || !action) {
    throw new Error('Name, Trigger, and Action are required');
  }

  await prisma.automationRule.create({
    data: {
      name,
      trigger,
      condition: condition || null,
      action,
    },
  });

  revalidatePath('/automations');
  redirect('/automations');
}

export async function toggleRuleStatus(id: string, active: boolean) {
  await requireOperator();
  await prisma.automationRule.update({
    where: { id },
    data: { isActive: active },
  });
  revalidatePath('/automations');
}

async function seedRules() {
  const mockRules = [
    {
      name: 'Staging Build Failure Autopilot',
      trigger: 'BUILD_FAILURE',
      condition: "branch == 'staging'",
      action: 'TRIGGER_SELF_HEALING',
      isActive: true,
    },
    {
      name: 'Staging Cluster Outage Recovery',
      trigger: 'HEALTH_DEGRADED',
      condition: '',
      action: 'AUTO_DELEGATE',
      isActive: true,
    },
    {
      name: 'Production Deploy Security Auditor',
      trigger: 'DEPLOYMENT_SUCCESS',
      condition: "branch == 'main'",
      action: 'LOG_AUDIT',
      isActive: true,
    },
  ];

  for (const rule of mockRules) {
    await prisma.automationRule.create({
      data: rule,
    });
  }
}
