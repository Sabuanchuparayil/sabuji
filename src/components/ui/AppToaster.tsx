'use client';

import { Toaster } from 'sonner';

export function AppToaster() {
  return (
    <Toaster
      position="top-right"
      closeButton
      richColors
      duration={4000}
      toastOptions={{
        className: 'text-sm',
        style: { maxWidth: '420px' },
      }}
    />
  );
}
