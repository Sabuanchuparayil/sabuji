"use client";

import { HelpButton } from "@/components/ui/HelpButton";
import { NpsPrompt } from "@/components/ui/NpsPrompt";
import { useNotificationStream } from "@/hooks/use-notification-stream";

export function DashboardFloatingWidgets() {
  useNotificationStream();

  return (
    <>
      <NpsPrompt />
      <HelpButton />
    </>
  );
}
