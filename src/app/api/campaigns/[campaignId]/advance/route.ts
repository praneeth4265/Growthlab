import { NextResponse } from 'next/server';
import { requireAuthUser, requireCampaignOwner } from '@/server/permissions';
import { advanceCampaign } from '@/server/campaign-service';
import { advanceCampaignSchema } from '@/validation/campaign';
import { errorResponse } from '@/server/http-errors';
import type { DecisionInput } from '@/domain/simulation/types';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ campaignId: string }> },
) {
  try {
    const user = await requireAuthUser();
    const { campaignId } = await params;
    await requireCampaignOwner(campaignId, user.id);

    const idempotencyKey = request.headers.get('Idempotency-Key');
    if (!idempotencyKey || idempotencyKey.length > 100) {
      return NextResponse.json(
        { error: 'A valid Idempotency-Key header is required' },
        { status: 400 },
      );
    }

    const validated = advanceCampaignSchema.parse(await request.json());

    const campaign = await advanceCampaign(
      campaignId,
      validated.expectedCurrentDay,
      validated.decision as DecisionInput,
      idempotencyKey,
    );

    return NextResponse.json(campaign);
  } catch (error) {
    return errorResponse(error, 'Error advancing campaign');
  }
}
