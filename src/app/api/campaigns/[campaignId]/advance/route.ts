import { NextResponse } from 'next/server';
import { requireAuthUser, requireCampaignOwner } from '@/server/permissions';
import { advanceCampaign } from '@/server/campaign-service';
import { advanceCampaignSchema } from '@/validation/campaign';
import { z } from 'zod';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ campaignId: string }> },
) {
  try {
    const user = await requireAuthUser();
    const { campaignId } = await params;
    await requireCampaignOwner(campaignId, user.id);

    const idempotencyKey = request.headers.get('Idempotency-Key') || request.headers.get('idempotency-key');
    if (!idempotencyKey) {
      return NextResponse.json(
        { error: 'Idempotency-Key header is required' },
        { status: 400 },
      );
    }

    const body = await request.json();
    const validated = advanceCampaignSchema.parse(body);

    const updatedCampaign = await advanceCampaign(
      campaignId,
      validated.expectedCurrentDay,
      validated.decision as any,
      idempotencyKey,
    );

    return NextResponse.json(updatedCampaign);
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (msg === 'FORBIDDEN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    if (msg === 'NOT_FOUND') return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (msg === 'DAY_MISMATCH') return NextResponse.json({ error: 'Day mismatch — campaign state has advanced' }, { status: 409 });
    if (msg === 'CAMPAIGN_NOT_ACTIVE') return NextResponse.json({ error: 'Campaign is not active' }, { status: 400 });

    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Validation failed', details: error.issues }, { status: 422 });
    }

    console.error('Error advancing campaign:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
