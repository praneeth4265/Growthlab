import { NextResponse } from 'next/server';
import { requireAdminUser } from '@/server/permissions';
import { createScenarioDraftSchema } from '@/validation/scenario';
import { validateScenarioConfig } from '@/server/scenario-service';
import { prisma } from '@/server/db';
import { z } from 'zod';

export async function POST(request: Request) {
  try {
    await requireAdminUser();
    const body = await request.json();
    const validated = createScenarioDraftSchema.parse(body);

    const scenario = await prisma.scenario.create({
      data: {
        slug: validated.slug,
        title: validated.title,
        status: 'DRAFT',
      },
    });

    const version = await prisma.scenarioVersion.create({
      data: {
        scenarioId: scenario.id,
        version: 1,
        title: validated.title,
        summary: validated.summary,
        industry: validated.industry,
        difficulty: validated.difficulty,
        durationDays: validated.durationDays,
        totalBudget: validated.totalBudget,
        learningOutcome: validated.learningOutcome,
        config: JSON.stringify(validated.config),
      },
    });

    return NextResponse.json({ scenario, version }, { status: 201 });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (msg === 'FORBIDDEN') return NextResponse.json({ error: 'Forbidden — ADMIN role required' }, { status: 403 });

    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Validation failed', details: error.issues }, { status: 422 });
    }

    console.error('Error creating scenario draft:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET() {
  try {
    await requireAdminUser();
    const scenarios = await prisma.scenario.findMany({
      include: {
        versions: { orderBy: { version: 'desc' } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return NextResponse.json(scenarios);
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (msg === 'FORBIDDEN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    console.error('Error listing scenarios:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
