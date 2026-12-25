import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';

/**
 * Records which active rules match an event. Rule actions are not implemented:
 * no agent is dispatched, no ticket assigned and no audit entry written, so the
 * activity log must not say otherwise. Agent work is delegated through the
 * DevOps Control Tower (DEVOPS-CON-6), not from here.
 */
export async function triggerAutomationEvent(triggerType: string, payload: {
  branch?: string;
  repoName?: string;
  prNumber?: number;
  environmentName?: string;
  statusDetails?: string;
  actor?: string;
}) {
  const activeRules = await prisma.automationRule.findMany({
    where: {
      trigger: triggerType,
      isActive: true,
    },
  });

  console.log(`[RulesEngine] Ingested event ${triggerType}. Found ${activeRules.length} matching active rules.`);

  for (const rule of activeRules) {
    // Condition checks (basic evaluation)
    if (rule.condition) {
      if (rule.condition.includes("branch == 'main'") && payload.branch !== 'main') {
        continue;
      }
      if (rule.condition.includes("branch == 'staging'") && payload.branch !== 'staging') {
        continue;
      }
    }

    const source = [payload.repoName, payload.branch, payload.environmentName]
      .filter(Boolean)
      .join(', ');

    await prisma.activityLog.create({
      data: {
        actor: 'System',
        actorIcon: 'system',
        action: `Rule [${rule.name}] matched ${triggerType}${source ? ` (${source})` : ''}. ${rule.action} is not implemented, so no action was taken.`,
        target: 'SYSTEM',
      },
    });

    console.log(`[RulesEngine] Rule [${rule.name}] matched; ${rule.action} is not implemented.`);
  }

  revalidatePath('/');
}
