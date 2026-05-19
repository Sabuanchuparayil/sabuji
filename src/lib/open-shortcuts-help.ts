/** Dispatched to open the dashboard shortcuts help dialog (see DashboardShortcuts). */
export const SHORTCUTS_HELP_EVENT = "sabuji-open-shortcuts-help";

export function openShortcutsHelp(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SHORTCUTS_HELP_EVENT));
  }
}
