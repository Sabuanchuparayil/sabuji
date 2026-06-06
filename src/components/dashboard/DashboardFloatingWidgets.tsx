"use client";

import { HelpButton } from "@/components/ui/HelpButton";
import { NpsPrompt } from "@/components/ui/NpsPrompt";
import { useNotificationStream } from "@/hooks/use-notification-stream";

export function DashboardFloatingWidgets() {
  useNotificationStream();

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3 pointer-events-none">
      <div className="pointer-events-auto">
        <NpsPrompt embedded />
      </div>
      <div className="pointer-events-auto">
        <HelpButton embedded />
      </div>
    </div>
  );
}
