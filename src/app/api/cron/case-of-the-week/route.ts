import { NextResponse } from 'next/server';
import { sendCaseOfTheWeekEmails } from '@/server/email/case-of-the-week-email';

/** Weekly cron (see vercel.json). Vercel sends "Authorization: Bearer CRON_SECRET". */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;
  return NextResponse.json(await sendCaseOfTheWeekEmails(appUrl));
}
