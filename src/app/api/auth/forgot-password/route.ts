import { prisma } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { checkRateLimitAsync, getClientIp } from '@/lib/rateLimit';
import { sendPasswordResetEmail } from '@/lib/email';

const RESET_EXPIRY_HOURS = 1;

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const { allowed, retryAfter } = await checkRateLimitAsync(ip, 'forgot');
  if (!allowed) {
    return NextResponse.json(
      { error: 'Too many attempts. Try again later.' },
      { status: 429, headers: retryAfter ? { 'Retry-After': String(retryAfter) } : undefined }
    );
  }
  try {
    const { email } = await request.json();
    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    // Always return 200 to avoid email enumeration
    const successMessage = 'If that email is registered, you will receive a reset link.';
    if (!user) {
      return NextResponse.json({ message: successMessage });
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + RESET_EXPIRY_HOURS);

    await prisma.passwordResetToken.create({
      data: {
        email: user.email,
        token,
        expiresAt,
      },
    });

    const baseUrl = process.env.NEXTAUTH_URL || request.nextUrl.origin;
    const resetLink = `${baseUrl}/auth/reset-password?token=${token}`;

    // Send email via Resend in production; in dev show link in response
    const emailSent = await sendPasswordResetEmail(user.email, resetLink);

    if (process.env.NODE_ENV !== 'production') {
      return NextResponse.json({
        message: successMessage,
        resetLink,
        emailSent,
      });
    }

    return NextResponse.json({ message: successMessage });
  } catch (e) {
    console.error('Forgot password error:', e);
    return NextResponse.json({ error: 'Something went wrong' }, { status: 500 });
  }
}
