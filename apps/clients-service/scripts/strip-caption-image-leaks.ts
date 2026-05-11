#!/usr/bin/env npx tsx
/**
 * Strip leaked AI image-brief blocks from calendar captions (ContentItem, ContentVariation, ContentVersion).
 *
 * Usage (from apps/clients-service):
 *   pnpm run strip-caption-leaks              # dry run
 *   pnpm run strip-caption-leaks:apply        # write changes
 *
 * Or: npx tsx scripts/strip-caption-image-leaks.ts [--apply]
 * Uses CLIENTS_DATABASE_URL from .env (repo root or apps/clients-service), or local default.
 */

import "./bootstrap-env";
import { PrismaClient } from "../src/generated/clients-client/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  captionLooksLikeLeakedImagePrompt,
  stripInternalMediaPromptsFromCaption,
} from "../src/lib/sanitize-calendar-caption";

const DEFAULT_DB = "postgresql://localhost:5432/sabuji_clients";
const connectionString = process.env.CLIENTS_DATABASE_URL?.trim() || DEFAULT_DB;

const adapter = new PrismaPg({
  connectionString,
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

const prisma = new PrismaClient({ adapter, log: [] });

const captionLeakHints = {
  OR: [
    { caption: { contains: "Hero Image", mode: "insensitive" as const } },
    { caption: { contains: "Mood/Subject", mode: "insensitive" as const } },
    { caption: { contains: "Picture a ", mode: "insensitive" as const } },
    { caption: { contains: "Visual prompt", mode: "insensitive" as const } },
    { caption: { contains: "Image Mood", mode: "insensitive" as const } },
    { caption: { contains: "shot list", mode: "insensitive" as const } },
  ],
};

function wantsApply(): boolean {
  return process.argv.some((a) => a === "--apply");
}

async function main() {
  const apply = wantsApply();
  if (!process.env.CLIENTS_DATABASE_URL?.trim() && connectionString === DEFAULT_DB) {
    console.warn(`CLIENTS_DATABASE_URL not set; using default ${DEFAULT_DB}`);
  }

  let contentUpdated = 0;
  let contentNoop = 0;
  let variationUpdated = 0;
  let versionUpdated = 0;

  const items = await prisma.contentItem.findMany({
    where: captionLeakHints,
    select: { id: true, clientId: true, caption: true },
  });

  for (const row of items) {
    if (!captionLooksLikeLeakedImagePrompt(row.caption)) {
      contentNoop++;
      continue;
    }
    const next = stripInternalMediaPromptsFromCaption(row.caption);
    if (next === row.caption.trim()) {
      contentNoop++;
      continue;
    }
    if (!next.trim()) {
      console.warn(`[ContentItem ${row.id}] skip: caption would become empty`);
      contentNoop++;
      continue;
    }
    if (apply) {
      await prisma.contentItem.update({ where: { id: row.id }, data: { caption: next } });
    }
    contentUpdated++;
  }

  const vars = await prisma.contentVariation.findMany({
    where: {
      OR: [
        ...captionLeakHints.OR,
        { editedCaption: { contains: "Hero Image", mode: "insensitive" } },
        { editedCaption: { contains: "Mood/Subject", mode: "insensitive" } },
        { editedCaption: { contains: "Picture a ", mode: "insensitive" } },
        { editedCaption: { contains: "Visual prompt", mode: "insensitive" } },
      ],
    },
    select: { id: true, caption: true, editedCaption: true },
  });

  for (const row of vars) {
    const cap = row.caption;
    const edit = row.editedCaption;
    const newCap = captionLooksLikeLeakedImagePrompt(cap) ? stripInternalMediaPromptsFromCaption(cap) : cap;
    const newEdit =
      edit && captionLooksLikeLeakedImagePrompt(edit) ? stripInternalMediaPromptsFromCaption(edit) : edit ?? null;

    const capChanged = newCap.trim() !== cap.trim() && newCap.trim().length > 0;
    const editChanged =
      edit &&
      newEdit &&
      newEdit.trim() !== edit.trim() &&
      newEdit.trim().length > 0;

    if (!capChanged && !editChanged) continue;
    if (capChanged && !newCap.trim()) {
      console.warn(`[ContentVariation ${row.id}] skip: caption would become empty`);
      continue;
    }
    if (apply) {
      await prisma.contentVariation.update({
        where: { id: row.id },
        data: {
          ...(capChanged ? { caption: newCap } : {}),
          ...(editChanged ? { editedCaption: newEdit } : {}),
        },
      });
    }
    variationUpdated++;
  }

  const versions = await prisma.contentVersion.findMany({
    where: captionLeakHints,
    select: { id: true, caption: true },
  });

  for (const row of versions) {
    if (!captionLooksLikeLeakedImagePrompt(row.caption)) continue;
    const next = stripInternalMediaPromptsFromCaption(row.caption);
    if (next === row.caption.trim() || !next.trim()) continue;
    if (apply) {
      await prisma.contentVersion.update({ where: { id: row.id }, data: { caption: next } });
    }
    versionUpdated++;
  }

  console.log(apply ? "APPLY — writes completed." : "DRY RUN — use pnpm run strip-caption-leaks:apply to write.");
  console.log(`ContentItem: ${contentUpdated} to update, ${contentNoop} hint rows unchanged/skipped (${items.length} DB matches)`);
  console.log(`ContentVariation: ${variationUpdated} to update (${vars.length} DB matches)`);
  console.log(`ContentVersion: ${versionUpdated} to update (${versions.length} DB matches)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
