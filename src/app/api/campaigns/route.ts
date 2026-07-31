import { NextResponse } from 'next/server';
import { requireAuthUser } from '@/server/permissions';
import { createCampaign } from '@/server/campaign-service';
import { createCampaignSchema } from '@/validation/campaign';
import { prisma } from '@/server/db';
import { z } from 'zod';

export async function POST(request: Request) {
  try {
    const user = await requireAuthUser();
    const body = await request.json();
    const validated = createCampaignSchema.parse(body);

    const campaign = await createCampaign(user.id, validated as any);
    return NextResponse.json(campaign, { status: 201 });
  } catch (error) {
    if ((error as Error).message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if ((error as Error).message === 'SCENARIO_NOT_FOUND') {
      return NextResponse.json({ error: 'Scenario not found' }, { status: 404 });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Validation failed', details: error.issues }, { status: 422 });
    }
    console.error('Error creating campaign:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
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
    if ((error as Error).message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('Error fetching campaigns:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
