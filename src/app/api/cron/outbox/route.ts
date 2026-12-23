import { NextResponse } from 'next/server';
import { deleteStaleGuests } from '@/server/guest-service';
import { drainOutbox } from '@/server/gtm/outbox';

export const maxDuration = 300;

/** Daily: clear out guests who never came back, and send anything the after-response delivery missed (see vercel.json). */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const guestsDeleted = await deleteStaleGuests();
  return NextResponse.json({ ...(await drainOutbox({ limit: 100 })), guestsDeleted });
}
