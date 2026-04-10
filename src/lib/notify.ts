import { toast as sonnerToast } from "sonner";

/** Unified toast API (Sonner) for success, errors, and neutral messages. */
export const notify = {
  success: (message: string, description?: string) =>
    sonnerToast.success(message, description ? { description } : undefined),
  error: (message: string, description?: string) =>
    sonnerToast.error(message, description ? { description } : undefined),
  info: (message: string, description?: string) =>
    sonnerToast.info(message, description ? { description } : undefined),
  loading: (message: string) => sonnerToast.loading(message),
  promise: sonnerToast.promise,
};
