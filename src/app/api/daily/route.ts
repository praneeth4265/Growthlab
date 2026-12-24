import { NextResponse } from 'next/server';
import { z } from 'zod';
import { istDayKey } from '@/domain/retention/days';
import { scoreDailyFive } from '@/domain/retention/daily';
import { prisma } from '@/server/db';
import { errorResponse, readJson } from '@/server/http-errors';
import { requireAuthUser } from '@/server/permissions';
import { enforceRateLimit } from '@/server/rate-limit';

const bodySchema = z.strictObject({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), answers: z.array(z.boolean()).length(5) });

/** Save today's five. The score is worked out here, and the first set of answers stands. */
export async function POST(request: Request) {
  try {
    const user = await requireAuthUser();
    await enforceRateLimit(`daily:${user.id}`, 20, 3600);
    const { day, answers } = bodySchema.parse(await readJson(request));
    const today = istDayKey(new Date());
    // Someone who started just before midnight still gets their score, but only for today's set.
    if (day !== today) return NextResponse.json({ error: 'A new set is out. Refresh to play it.', code: 'NEW_DAY' }, { status: 409 });
    const saved = await prisma.dailyAnswer.upsert({
      where: { userId_day: { userId: user.id, day } },
      create: { userId: user.id, day, answers: JSON.stringify(answers), correct: scoreDailyFive(day, answers) },
      update: {},
    });
    return NextResponse.json({ correct: saved.correct });
  } catch (error) {
    return errorResponse(error, 'Error saving the daily five');
  }
}
