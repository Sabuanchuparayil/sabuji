/** Known Prisma codes when the DB is behind the generated client (missing column/table). */
export function isSchemaDriftError(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  return code === "P2022" || code === "P2010" || code === "P2021";
}
