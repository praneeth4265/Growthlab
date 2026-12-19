import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/http-errors';
import { requireAuthUser, requireCampaignOwner } from '@/server/permissions';
import { enforceRateLimit } from '@/server/rate-limit';
import { getOrCreateAiDebrief } from '@/server/ai/debrief-service';

export const maxDuration = 60;

export async function POST(_request: Request, { params }: { params: Promise<{ campaignId: string }> }) {
  try {
    const user = await requireAuthUser();
    const { campaignId } = await params;
    await requireCampaignOwner(campaignId, user.id);
    await enforceRateLimit(`ai-debrief:${user.id}`, 20, 60 * 60);
    return NextResponse.json(await getOrCreateAiDebrief(user.id, campaignId));
  } catch (error) {
    return errorResponse(error, 'Error creating AI debrief');
  }
}
