import { toast as sonnerToast, type ExternalToast } from "sonner";

function coerce(second?: string | ExternalToast): ExternalToast | undefined {
  if (second == null) return undefined;
  if (typeof second === "string") return { description: second };
  return second;
}

/** Unified toast API (Sonner): use this instead of importing `toast` from `sonner`. */
export const notify = {
  success: (message: string, opts?: string | ExternalToast) => sonnerToast.success(message, coerce(opts)),
  error: (message: string, opts?: string | ExternalToast) => sonnerToast.error(message, coerce(opts)),
  info: (message: string, opts?: string | ExternalToast) => sonnerToast.info(message, coerce(opts)),
  loading: (message: string) => sonnerToast.loading(message),
  promise: sonnerToast.promise,
  warning: (message: string, opts?: ExternalToast) => sonnerToast.warning(message, opts),
  message: (message: string, opts?: ExternalToast) => sonnerToast.message(message, opts),
};
