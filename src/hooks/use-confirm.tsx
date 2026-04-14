"use client";

import { useCallback, useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

export type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: "primary" | "destructive";
};

/**
 * Promise-based confirm dialog (replaces window.confirm).
 * Render `dialog` once near the root of your component tree.
 */
export function useConfirm() {
  const [state, setState] = useState<
    | (ConfirmOptions & {
        resolve: (v: boolean) => void;
      })
    | null
  >(null);

  const requestConfirm = useCallback((opts: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setState({ ...opts, resolve });
    });
  }, []);

  const onClose = useCallback(() => {
    if (state) {
      state.resolve(false);
      setState(null);
    }
  }, [state]);

  const onConfirm = useCallback(() => {
    if (state) {
      state.resolve(true);
      setState(null);
    }
  }, [state]);

  const dialog =
    state != null ? (
      <ConfirmDialog
        open
        title={state.title}
        description={state.description}
        confirmLabel={state.confirmLabel}
        cancelLabel={state.cancelLabel}
        confirmVariant={state.confirmVariant}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    ) : null;

  return { requestConfirm, dialog };
}
