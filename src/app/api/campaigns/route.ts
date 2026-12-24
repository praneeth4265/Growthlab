import { NextResponse } from 'next/server';
import { enforceRateLimit } from '@/server/rate-limit';
import { requireAuthUser } from '@/server/permissions';
import { assertMayPlayCampaign } from '@/server/guest-service';
import { createCampaign } from '@/server/campaign-service';
import { createCampaignSchema } from '@/validation/campaign';
import { errorResponse, readJson } from '@/server/http-errors';
import { prisma } from '@/server/db';

export async function POST(request: Request) {
  try {
    const user = await requireAuthUser();
    await enforceRateLimit(`run-create:${user.id}`, 30, 3600);
    const validated = createCampaignSchema.parse(await readJson(request));
    await assertMayPlayCampaign(user, validated.scenarioSlug);
    const campaign = await createCampaign(user.id, validated);
    return NextResponse.json(campaign, { status: 201 });
  } catch (error) {
    return errorResponse(error, 'Error creating campaign');
  }
}

export async function GET() {
  try {
    const user = await requireAuthUser();
    const campaigns = await prisma.campaign.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        title: true,
        status: true,
        currentDay: true,
        totalDays: true,
        finalScore: true,
        finalGrade: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json(campaigns);
  } catch (error) {
    return errorResponse(error, 'Error fetching campaigns');
  }
}
