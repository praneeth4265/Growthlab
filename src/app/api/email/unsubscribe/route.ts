import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/server/db';
import { errorResponse, readJson, ServiceError } from '@/server/http-errors';
import { verifyUnsubscribeToken } from '@/server/email/unsubscribe-token';

const schema = z.strictObject({ u: z.string().min(1).max(100), t: z.string().min(1).max(100) });

/** POST only, so email scanners that open links cannot unsubscribe people by accident. */
export async function POST(request: Request) {
  try {
    const { u, t } = schema.parse(await readJson(request));
    if (!verifyUnsubscribeToken(u, t)) throw new ServiceError('BAD_LINK', 400, 'This unsubscribe link is not valid.');
    await prisma.user.updateMany({ where: { id: u }, data: { consentEmail: false } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, 'Error unsubscribing');
  }
}
