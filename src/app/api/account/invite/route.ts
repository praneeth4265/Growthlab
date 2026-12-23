import { assertAccount } from '@/server/guest-service';
import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/http-errors';
import { requireAuthUser } from '@/server/permissions';
import { ensureInviteCode } from '@/server/account-service';

export async function POST() {
  try {
    const user = await requireAuthUser();
    assertAccount(user);
    return NextResponse.json({ code: await ensureInviteCode(user.id) });
  } catch (error) {
    return errorResponse(error, 'Error creating invite link');
  }
}
