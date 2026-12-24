import { NextResponse, after } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/server/db';
import { errorResponse, isUniqueConstraintError, readJson } from '@/server/http-errors';
import { getAuthUser } from '@/server/permissions';
import { enforceRateLimit } from '@/server/rate-limit';
import { ipKey, requestContext } from '@/server/request-context';
import { dispatchMetaEvent, isMetaEligible } from '@/server/tracking';
import { isClientEvent, sanitizeProps } from '@/lib/tracking/events';

const schema = z.strictObject({
  eventId: z.uuid(),
  name: z.string().refine(isClientEvent, 'Unknown event.'),
  props: z.record(z.string(), z.unknown()).optional(),
});

/**
 * Browser events (demo, planner, share). Recorded only when the visitor has
 * allowed analytics or ads measurement. Meta gets an event only with ads
 * consent, which is offered to adults only.
 */
export async function POST(request: Request) {
  try {
    const ctx = requestContext(request.headers);
    if (!ctx.consent || (!ctx.consent.analytics && !ctx.consent.ads)) return new NextResponse(null, { status: 204 });
    await enforceRateLimit(`events:${ipKey(ctx.ip)}`, 60, 60);

    const input = schema.parse(await readJson(request));
    if (!isClientEvent(input.name)) return new NextResponse(null, { status: 204 });
    const user = await getAuthUser();
    // Anonymous visitors confirm they are 18+ when they turn on ads measurement.
    const adult = user ? user.isAdult : ctx.consent.ads;
    const eligible = isMetaEligible(input.name, ctx.consent.ads, adult);

    try {
      await prisma.trackingEvent.create({
        data: {
          id: input.eventId,
          name: input.name,
          userId: user?.id,
          anonId: ctx.anonId,
          props: JSON.stringify(sanitizeProps(input.name, input.props)),
          consentAnalytics: ctx.consent.analytics,
          consentAds: ctx.consent.ads,
          metaStatus: eligible ? 'PENDING' : 'NOT_ELIGIBLE',
        },
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) return new NextResponse(null, { status: 204 }); // already recorded
      throw error;
    }

    if (eligible) after(() => dispatchMetaEvent(input.eventId, input.name, ctx, user?.id ?? ctx.anonId));
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorResponse(error, 'Error recording event');
  }
}
