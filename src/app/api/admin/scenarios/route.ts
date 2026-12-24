import { NextResponse } from 'next/server';
import { errorResponse, isUniqueConstraintError, readJson, ServiceError } from '@/server/http-errors';
import { requireAdminUser } from '@/server/permissions';
import { createScenarioDraftSchema } from '@/validation/scenario';
import { prisma } from '@/server/db';

export async function POST(request: Request) {
  try {
    await requireAdminUser();
    const body = await readJson(request);
    const validated = createScenarioDraftSchema.parse(body);

    // One nested write, so a failure cannot leave a scenario without a version.
    const { versions, ...scenario } = await prisma.scenario.create({
      data: {
        slug: validated.slug,
        title: validated.title,
        status: 'DRAFT',
        versions: {
          create: {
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
        },
      },
      include: { versions: true },
    }).catch(e => {
      throw isUniqueConstraintError(e) ? new ServiceError('SLUG_TAKEN', 409, 'A scenario with this slug already exists.') : e;
    });

    return NextResponse.json({ scenario, version: versions[0] }, { status: 201 });
  } catch (error) {
    return errorResponse(error, 'Error creating scenario draft');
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
    return errorResponse(error, 'Error listing scenarios');
  }
}
