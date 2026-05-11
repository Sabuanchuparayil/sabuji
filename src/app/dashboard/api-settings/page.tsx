import { redirect } from "next/navigation";

/** Back-compat: consolidated under Settings → API Keys */
export default function DashboardApiSettingsRedirect() {
  redirect("/dashboard/settings?tab=api-keys");
}
