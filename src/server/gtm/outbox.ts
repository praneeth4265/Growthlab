import { randomUUID } from 'crypto';
import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../db';
import { DELIVERY_HEADER, MAX_ATTEMPTS, SIGNATURE_HEADER, TIMESTAMP_HEADER, backoffMinutes, signBody } from '../../lib/webhook';

type Db = PrismaClient | Prisma.TransactionClient;

export type OutboxTopic = 'contact.upsert' | 'contact.delete' | 'organisation.enrich';

/** Queue a message for n8n. Pass a transaction client to commit it with the action. */
export async function enqueue(db: Db, topic: OutboxTopic, payload: Record<string, unknown>): Promise<string> {
  const id = randomUUID();
  await db.outboxMessage.create({ data: { id, topic, payload: JSON.stringify(payload) } });
  return id;
}

/** The launch-month switch: nothing is queued for n8n unless this is "true". */
export function automationsEnabled(): boolean {
  return process.env.AUTOMATIONS_ENABLED === 'true';
}

export function outboxConfigured(): boolean {
  return Boolean(process.env.N8N_WEBHOOK_URL && process.env.N8N_WEBHOOK_SECRET);
}

/**
 * Post due messages to n8n, oldest first. Each message is claimed before
 * sending (attempts + 1 and a later retry time), so two drainers never send
 * the same message at once. n8n must treat the delivery id as idempotent.
 */
export async function drainOutbox({ limit = 20, now = new Date() } = {}) {
  if (!outboxConfigured()) return { sent: 0, failed: 0, skipped: 'not_configured' as const };
  const url = process.env.N8N_WEBHOOK_URL!;
  const secret = process.env.N8N_WEBHOOK_SECRET!;
  const due = await prisma.outboxMessage.findMany({
    where: { status: 'PENDING', nextAttemptAt: { lte: now } },
    orderBy: { createdAt: 'asc' },
    take: limit,
  });

  let sent = 0;
  let failed = 0;
  for (const m of due) {
    const attempt = m.attempts + 1;
    const claimed = await prisma.outboxMessage.updateMany({
      where: { id: m.id, status: 'PENDING', attempts: m.attempts },
      data: { attempts: attempt, nextAttemptAt: new Date(now.getTime() + backoffMinutes(attempt) * 60_000) },
    });
    if (claimed.count === 0) continue;

    const body = JSON.stringify({ id: m.id, topic: m.topic, createdAt: m.createdAt.toISOString(), payload: JSON.parse(m.payload) });
    const timestamp = Math.floor(Date.now() / 1000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [SIGNATURE_HEADER]: signBody(secret, timestamp, body),
          [TIMESTAMP_HEADER]: String(timestamp),
          [DELIVERY_HEADER]: m.id,
        },
        body,
        // n8n answers only after Brevo and HubSpot accepted the contact.
        signal: AbortSignal.timeout(25_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await prisma.outboxMessage.update({ where: { id: m.id }, data: { status: 'SENT', sentAt: new Date(), lastError: null, ...(m.topic === 'contact.delete' ? { payload: '{}' } : {}) } });
      sent++;
    } catch (error) {
      failed++;
      await prisma.outboxMessage.update({
        where: { id: m.id },
        data: { lastError: (error as Error).message.slice(0, 300), status: attempt >= MAX_ATTEMPTS ? 'DEAD' : 'PENDING' },
      });
    }
  }
  return { sent, failed, skipped: null };
}

/** Put dead messages back in the queue (admin action). */
export async function retryDeadMessages() {
  const r = await prisma.outboxMessage.updateMany({ where: { status: 'DEAD' }, data: { status: 'PENDING', attempts: 0, nextAttemptAt: new Date() } });
  return r.count;
}
