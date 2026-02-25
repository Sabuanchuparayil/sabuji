/**
 * Map API status codes and common error messages to user-facing text.
 */

const STATUS_MESSAGES: Record<number, string> = {
  400: 'Invalid request. Please check your input.',
  401: 'Please sign in again.',
  402: 'Insufficient credits. Contact your Sabuji admin or check Usage & billing.',
  403: 'You don’t have permission to do this.',
  404: 'The requested item was not found.',
  429: 'Too many attempts. Please try again later.',
  500: 'Something went wrong. Please try again.',
};

export function messageForStatus(status: number): string {
  return STATUS_MESSAGES[status] ?? 'Something went wrong. Please try again.';
}

export function messageFromApi(status: number, bodyError?: string | null): string {
  if (bodyError && typeof bodyError === 'string' && bodyError.trim()) {
    const msg = bodyError.trim();
    if (status === 402 && !msg.toLowerCase().includes('credit')) return 'Insufficient credits. Contact your Sabuji admin or check Usage & billing.';
    if (status === 429) return 'Too many attempts. Please try again later.';
    if (status === 503 && !msg.toLowerCase().includes('unavailable')) return 'Service temporarily unavailable. Please try again.';
    return msg;
  }
  return messageForStatus(status);
}
