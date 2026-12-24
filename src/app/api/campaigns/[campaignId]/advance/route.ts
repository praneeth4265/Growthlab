import { NextResponse } from 'next/server';
import { syncAfterResponse } from '@/server/gtm/contact-sync';
import { enforceRateLimit } from '@/server/rate-limit';
import { requireAuthUser, requireCampaignOwner } from '@/server/permissions';
import { advanceCampaign } from '@/server/campaign-service';
import { advanceCampaignSchema } from '@/validation/campaign';
import { errorResponse, readJson } from '@/server/http-errors';
import type { DecisionInput } from '@/domain/simulation/types';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ campaignId: string }> },
) {
  try {
    const user = await requireAuthUser();
    await enforceRateLimit(`advance:${user.id}`, 120, 60);
    const { campaignId } = await params;
    await requireCampaignOwner(campaignId, user.id);

    const idempotencyKey = request.headers.get('Idempotency-Key');
    if (!idempotencyKey || idempotencyKey.length > 100) {
      return NextResponse.json(
        { error: 'A valid Idempotency-Key header is required' },
        { status: 400 },
      );
    }

    const validated = advanceCampaignSchema.parse(await readJson(request));

    const campaign = await advanceCampaign(
      campaignId,
      validated.expectedCurrentDay,
      validated.decision as DecisionInput,
      idempotencyKey,
      validated.guess,
    );

    if (campaign.status === 'COMPLETED') syncAfterResponse(user.id);
    return NextResponse.json(campaign);
  } catch (error) {
    return errorResponse(error, 'Error advancing campaign');
  }
}
