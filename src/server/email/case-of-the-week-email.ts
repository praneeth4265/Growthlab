import { prisma } from '../db';
import { getCase } from '../../domain/cases/catalogue';
import { caseOfTheWeek } from '../../domain/retention/case-of-the-week';
import { istDayKey } from '../../domain/retention/days';
import { sendBrevoEmail } from './brevo';
import { unsubscribeToken } from './unsubscribe-token';

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * One email a week to adults who opted in, only while EMAIL_OUTREACH_ENABLED
 * is "true". Each email links to the case and to a one-click unsubscribe page.
 */
export async function sendCaseOfTheWeekEmails(appUrl: string, now = new Date()) {
  if (process.env.EMAIL_OUTREACH_ENABLED !== 'true') return { sent: 0, skipped: 'outreach off' };
  const spotlight = caseOfTheWeek(istDayKey(now));
  const def = getCase(spotlight.slug)!;
  const recipients = await prisma.user.findMany({
    where: { consentEmail: true, isAdult: true },
    select: { id: true, email: true, name: true },
    take: 300, // Brevo's free plan allows 300 emails a day.
  });

  let sent = 0;
  for (const r of recipients) {
    const caseUrl = `${appUrl}/cases/${spotlight.slug}`;
    const unsubscribeUrl = `${appUrl}/unsubscribe?u=${encodeURIComponent(r.id)}&t=${unsubscribeToken(r.id)}`;
    const subject = `Case of the week: ${def.title}`;
    const text = `This week's diagnosis case: ${def.title}\n\nPlay it free: ${caseUrl}\n\nYou get this because you asked for the weekly case. Stop these emails: ${unsubscribeUrl}`;
    const html = `<p>This week's diagnosis case:</p><p><strong>${escapeHtml(def.title)}</strong></p><p><a href="${caseUrl}">Play it free</a></p><p style="color:#666;font-size:12px">You get this because you asked for the weekly case. <a href="${unsubscribeUrl}">Stop these emails</a>.</p>`;
    if (await sendBrevoEmail(r, subject, html, text)) sent++;
  }
  return { sent, recipients: recipients.length };
}
