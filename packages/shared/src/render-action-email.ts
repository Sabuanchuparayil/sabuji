/**
 * Replace {{variable}} placeholders in action email templates.
 */
export function renderActionEmail(
  template: string,
  variables: Record<string, string>
): string {
  let result = template;
  for (const [key, value] of Object.entries(variables)) {
    const pattern = new RegExp(`\\{\\{${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\}\\}`, "g");
    result = result.replace(pattern, value ?? "");
  }
  return result;
}
