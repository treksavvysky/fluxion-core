import { prisma } from '@/lib/prisma';

export async function checkProjectClosureAndDurableDocs(projectId: string, status: string) {
  if (status === 'Active') {
    const docs = await prisma.document.findMany({
      where: { projectId, docType: { in: ['Charter', 'Design', 'Risk'] } }
    });
    const foundTypes = new Set(docs.map(d => d.docType));
    const missing = ['Charter', 'Design', 'Risk'].filter(t => !foundTypes.has(t));
    if (missing.length > 0) {
      throw new Error(`Cannot transition project to Active: missing required documents: ${missing.join(', ')}`);
    }
  } else if (status === 'Completed') {
    const docs = await prisma.document.findMany({
      where: { projectId, docType: { in: ['Charter', 'Design', 'Risk', 'Retrospective'] } }
    });
    const foundTypes = new Set(docs.map(d => d.docType));
    const missingDocs = ['Charter', 'Design', 'Risk', 'Retrospective'].filter(t => !foundTypes.has(t));
    if (missingDocs.length > 0) {
      throw new Error(`Cannot transition project to Completed: missing required documents: ${missingDocs.join(', ')}`);
    }

    const openIssues = await prisma.issue.findMany({
      where: {
        projectId,
        status: { notIn: ['Done', 'Cancelled'] }
      }
    });
    if (openIssues.length > 0) {
      const ids = openIssues.map(i => i.identifier).join(', ');
      throw new Error(`Cannot transition project to Completed: there are open issues: ${ids}`);
    }
  }
}
