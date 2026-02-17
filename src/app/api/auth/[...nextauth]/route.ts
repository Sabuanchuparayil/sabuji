import { handlers } from '@/lib/auth';
import { checkRateLimitAsync, getClientIp } from '@/lib/rateLimit';
import { NextRequest, NextResponse } from 'next/server';

async function rateLimitedPost(request: NextRequest) {
  const ip = getClientIp(request);
  const { allowed, retryAfter } = await checkRateLimitAsync(ip, 'login');
  if (!allowed) {
    return NextResponse.json(
      { error: 'Too many login attempts. Try again later.' },
      { status: 429, headers: retryAfter ? { 'Retry-After': String(retryAfter) } : undefined }
    );
  }
  return handlers.POST(request);
}

export const GET = handlers.GET;
export const POST = rateLimitedPost;
