import { z } from 'zod';
import { prisma } from './db';
import { ServiceError, isUniqueConstraintError } from './http-errors';
import { BATCH_CODE, randomCode } from '../lib/codes';
import { recordServerEvent } from './tracking';
import { CASE_COMPLETION_SCORE } from '../domain/cases/skills';

const MAX_BATCHES_PER_TRAINER = 10;

export const createBatchSchema = z.strictObject({ name: z.string().trim().min(2, 'Give the batch a name.').max(80) });
export const joinBatchSchema = z.strictObject({ code: z.string().trim().toUpperCase().regex(BATCH_CODE, 'That code does not look right.') });

function sizeBucket(n: number): string {
  if (n < 10) return '0_9';
  if (n < 30) return '10_29';
  if (n < 100) return '30_99';
  return '100_plus';
}

/** Create a batch. The creator becomes a trainer (admins stay admins). */
export async function createBatch(userId: string, body: unknown) {
  const input = createBatchSchema.parse(body);
  const owned = await prisma.batch.count({ where: { ownerId: userId } });
  if (owned >= MAX_BATCHES_PER_TRAINER) throw new ServiceError('BATCH_LIMIT', 409, `You can run up to ${MAX_BATCHES_PER_TRAINER} batches.`);

  for (let i = 0; i < 5; i++) {
    try {
      return await prisma.$transaction(async tx => {
        const batch = await tx.batch.create({ data: { name: input.name, code: randomCode(6), ownerId: userId } });
        await tx.user.updateMany({ where: { id: userId, role: 'USER' }, data: { role: 'TRAINER' } });
        await recordServerEvent(tx, 'batch_created', userId, { batch_size_bucket: sizeBucket(0) });
        return { id: batch.id, name: batch.name, code: batch.code };
      });
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error; // code collision: try another
    }
  }
  throw new ServiceError('BATCH_CODE', 500, 'Could not create a batch code. Please try again.');
}

/**
 * The trainer's batches with totals only: members, runs completed and cases
 * passed. No list of learners (rosters are out of scope).
 */
export async function listMyBatches(userId: string) {
  const batches = await prisma.batch.findMany({
    where: { ownerId: userId },
    orderBy: { createdAt: 'desc' },
    select: { id: true, name: true, code: true, createdAt: true, members: { select: { id: true } } },
  });
  return Promise.all(batches.map(async b => {
    const memberIds = b.members.map(m => m.id);
    const [runsCompleted, casesCompleted] = await Promise.all([
      prisma.campaign.count({ where: { userId: { in: memberIds }, status: 'COMPLETED' } }),
      prisma.caseAttempt.count({ where: { userId: { in: memberIds }, status: 'SUBMITTED', score: { gte: CASE_COMPLETION_SCORE } } }),
    ]);
    return { id: b.id, name: b.name, code: b.code, createdAt: b.createdAt, members: memberIds.length, runsCompleted, casesCompleted };
  }));
}

/** Public: the batch name for a join link, nothing else. */
export async function lookupBatch(code: string) {
  const parsed = joinBatchSchema.safeParse({ code });
  if (!parsed.success) return null;
  return prisma.batch.findUnique({ where: { code: parsed.data.code }, select: { name: true, code: true } });
}

export async function joinBatch(userId: string, body: unknown) {
  const { code } = joinBatchSchema.parse(body);
  const batch = await prisma.batch.findUnique({ where: { code } });
  if (!batch) throw new ServiceError('BATCH_NOT_FOUND', 404, 'No batch has this code. Check it with your trainer.');
  await prisma.$transaction(async tx => {
    await tx.user.update({ where: { id: userId }, data: { batchId: batch.id } });
    // group_id is the opaque batch id, never its name.
    await recordServerEvent(tx, 'batch_joined', userId, { group_id: batch.id });
  });
  return { name: batch.name };
}
