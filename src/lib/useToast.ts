import { toast as sonnerToast } from 'sonner';

export function useToast() {
  return {
    toast: sonnerToast,
    success: (message: string, description?: string) =>
      sonnerToast.success(message, { description }),
    error: (message: string, description?: string) =>
      sonnerToast.error(message, { description }),
    promise: <T,>(promise: Promise<T>, messages: { loading: string; success: string; error: string }) =>
      sonnerToast.promise(promise, messages),
  };
}
