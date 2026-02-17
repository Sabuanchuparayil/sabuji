import { getTenantContext } from '@/lib/tenant';
import { prisma } from '@/lib/db';
import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';

export async function PATCH(request: NextRequest) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const { name, currentPassword, newPassword } = body;

  const updates: { name?: string; password?: string } = {};

  if (typeof name === 'string' && name.trim()) {
    updates.name = name.trim();
  }

  if (currentPassword != null && newPassword != null) {
    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return NextResponse.json(
        { error: 'New password must be at least 8 characters' },
        { status: 400 }
      );
    }
    const user = await prisma.user.findUnique({
      where: { id: ctx.user.id },
      select: { password: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    const match = await bcrypt.compare(String(currentPassword), user.password);
    if (!match) {
      return NextResponse.json({ error: 'Current password is incorrect' }, { status: 400 });
    }
    updates.password = await bcrypt.hash(newPassword, 10);
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'No valid updates' }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: ctx.user.id },
    data: updates,
  });

  return NextResponse.json({ ok: true });
}
