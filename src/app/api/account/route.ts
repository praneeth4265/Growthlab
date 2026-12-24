import { assertAccount } from '@/server/guest-service';
import { NextResponse } from 'next/server';
import { syncAfterResponse } from '@/server/gtm/contact-sync';
import { z } from 'zod';
import { errorResponse, readJson } from '@/server/http-errors';
import { requireSignedIn } from '@/server/permissions';
import { deleteAccount, getAccount, updateAccount } from '@/server/account-service';

export async function GET() {
  try {
    const user = await requireSignedIn();
    return NextResponse.json(await getAccount(user.id));
  } catch (error) {
    return errorResponse(error, 'Error loading account');
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireSignedIn();
    assertAccount(user);
    await updateAccount(user.id, await readJson(request));
    syncAfterResponse(user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, 'Error updating account');
  }
}

const deleteSchema = z.strictObject({ confirm: z.literal('DELETE', 'Type DELETE to confirm.') });

/** Permanently delete the account and everything in it. */
export async function DELETE(request: Request) {
  try {
    const user = await requireSignedIn();
    deleteSchema.parse(await readJson(request));
    await deleteAccount(user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, 'Error deleting account');
  }
}
