import { assertAccount } from '@/server/guest-service';
import { NextResponse } from 'next/server';
import { errorResponse, readJson } from '@/server/http-errors';
import { requireAuthUser } from '@/server/permissions';
import { enforceRateLimit } from '@/server/rate-limit';
import { setUserOrganisation } from '@/server/gtm/organisation-service';
import { syncAfterResponse } from '@/server/gtm/contact-sync';

/** Set, change or clear where the learner studies or works. */
export async function PUT(request: Request) {
  try {
    const user = await requireAuthUser();
    assertAccount(user);
    await enforceRateLimit(`org-set:${user.id}`, 20, 60 * 60);
    const result = await setUserOrganisation(user.id, await readJson(request));
    syncAfterResponse(user.id);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, 'Error saving organisation');
  }
}
