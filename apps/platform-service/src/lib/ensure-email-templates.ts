import { prisma } from "./db";
import { EMAIL_TEMPLATE_SEEDS } from "./email-template-seeds";
import { svcLog } from "@sabuji/shared";

/** Upsert default action email templates (idempotent on startup). */
export async function ensureEmailTemplatesSeeded(): Promise<void> {
  for (const seed of EMAIL_TEMPLATE_SEEDS) {
    await prisma.emailTemplate.upsert({
      where: { slug: seed.slug },
      create: {
        slug: seed.slug,
        name: seed.name,
        description: seed.description,
        subject: seed.subject,
        htmlBody: seed.htmlBody,
        enabled: true,
        variables: seed.variables,
        category: seed.category,
      },
      update: {
        name: seed.name,
        description: seed.description,
        subject: seed.subject,
        htmlBody: seed.htmlBody,
        variables: seed.variables,
        category: seed.category,
      },
    });
  }
  svcLog.info("[email-templates] seeded", { count: EMAIL_TEMPLATE_SEEDS.length });
}
