import { z } from 'zod';
import { prisma } from './db';
import { ServiceError } from './http-errors';
import { CASES, getCase } from '../domain/cases/catalogue';
import {
  CASE_TIME_BUDGET_MINUTES,
  EVIDENCE_CARDS,
  RUBRIC,
  buildEvidence,
  minutesUsed,
  runCase,
  scoreCase,
  type EvidenceTable,
} from '../domain/cases/engine';
import { recordServerEvent } from './tracking';
import type { AuthUser } from './permissions';
import { assertMayPlayCase } from './guest-service';
import { scoreBand } from '../lib/tracking/events';
import { SKILL_LABELS, type CaseAnswer, type CaseDefinition, type CaseRun } from '../domain/cases/types';

// Runs are deterministic (fixed seed per case), so compute each once per server process.
const runCache = new Map<string, CaseRun>();
function caseRun(def: CaseDefinition): CaseRun {
  let run = runCache.get(def.slug);
  if (!run) {
    run = runCase(def);
    runCache.set(def.slug, run);
  }
  return run;
}

function requireCase(slug: string): CaseDefinition {
  const def = getCase(slug);
  if (!def) throw new ServiceError('CASE_NOT_FOUND', 404, 'Case not found');
  return def;
}

const RUBRIC_TEXT = [
  `Evidence ${RUBRIC.EVIDENCE}: open the reports that matter (you have ${CASE_TIME_BUDGET_MINUTES} minutes).`,
  `Diagnosis ${RUBRIC.DIAGNOSIS}: pick every real root cause; each wrong cause costs ${RUBRIC.DISTRACTOR_PENALTY}.`,
  `Action ${RUBRIC.ACTION}: choose what you would do next. A harmful action caps the case at ${RUBRIC.HARMFUL_CAP}.`,
  `Linking ${RUBRIC.LINKING}: back each cause with a report you opened.`,
];

/** Case list with the learner's best score on each. */
export async function listCases(userId: string) {
  const attempts = await prisma.caseAttempt.findMany({
    where: { userId, status: 'SUBMITTED' },
    select: { caseSlug: true, score: true },
  });
  return CASES.map(c => {
    const scores = attempts.filter(a => a.caseSlug === c.slug).map(a => a.score ?? 0);
    return {
      slug: c.slug,
      code: c.code,
      title: c.title,
      skill: c.skill,
      skillLabel: SKILL_LABELS[c.skill],
      difficulty: c.difficulty,
      attempts: scores.length,
      bestScore: scores.length > 0 ? Math.max(...scores) : null,
    };
  });
}

/** Everything needed to play a case, with no answers and no evidence data. */
export function getCaseForPlay(slug: string) {
  const def = requireCase(slug);
  const run = caseRun(def);
  return {
    slug: def.slug,
    code: def.code,
    title: def.title,
    skillLabel: SKILL_LABELS[def.skill],
    difficulty: def.difficulty,
    prompt: def.prompt(run),
    timeBudgetMinutes: CASE_TIME_BUDGET_MINUTES,
    rubric: RUBRIC_TEXT,
    cards: EVIDENCE_CARDS.map(c => ({ id: c.id, title: c.title, costMinutes: c.costMinutes })),
    rootCauses: def.rootCauses.map(c => ({ id: c.id, text: c.text })),
    actions: def.actions.map(a => ({ id: a.id, text: a.text })),
  };
}

function parseUnlocked(json: string): string[] {
  const parsed = JSON.parse(json) as unknown;
  return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
}

function evidenceFor(def: CaseDefinition, unlocked: string[]): Record<string, EvidenceTable> {
  const run = caseRun(def);
  return Object.fromEntries(
    unlocked
      .map(id => EVIDENCE_CARDS.find(c => c.id === id))
      .filter((c): c is (typeof EVIDENCE_CARDS)[number] => Boolean(c))
      .map(c => [c.id, buildEvidence(c.view, run)]),
  );
}

async function ownedAttempt(userId: string, attemptId: string) {
  const attempt = await prisma.caseAttempt.findUnique({ where: { id: attemptId } });
  if (!attempt) throw new Error('NOT_FOUND');
  if (attempt.userId !== userId) throw new Error('FORBIDDEN');
  return attempt;
}

/** Start a new attempt, or resume the learner's open one for this case. */
export async function startOrResumeAttempt(userId: string, slug: string) {
  const def = requireCase(slug);
  const open = await prisma.caseAttempt.findFirst({
    where: { userId, caseSlug: slug, status: 'IN_PROGRESS' },
    orderBy: { createdAt: 'desc' },
  });
  const attempt = open ?? (await prisma.$transaction(async tx => {
    const created = await tx.caseAttempt.create({ data: { userId, caseSlug: slug } });
    await recordServerEvent(tx, 'case_started', userId, { case_id: slug });
    return created;
  }));
  const unlocked = parseUnlocked(attempt.unlocked);
  return { attemptId: attempt.id, unlocked, minutesUsed: minutesUsed(unlocked), evidence: evidenceFor(def, unlocked) };
}

/** Unlock one evidence report, spending its time cost. */
export async function unlockEvidence(user: AuthUser, attemptId: string, cardId: string) {
  const attempt = await ownedAttempt(user.id, attemptId);
  if (attempt.status !== 'IN_PROGRESS') throw new ServiceError('ATTEMPT_CLOSED', 409, 'This attempt has already been submitted.');
  // Asked again here: a guest could have started every case before opening a report in any.
  await assertMayPlayCase(user, attempt.caseSlug);
  const def = requireCase(attempt.caseSlug);
  const card = EVIDENCE_CARDS.find(c => c.id === cardId);
  if (!card) throw new ServiceError('UNKNOWN_CARD', 422, 'Unknown report.');

  const unlocked = parseUnlocked(attempt.unlocked);
  if (!unlocked.includes(cardId)) {
    if (minutesUsed(unlocked) + card.costMinutes > CASE_TIME_BUDGET_MINUTES) {
      throw new ServiceError('OUT_OF_TIME', 409, `Not enough time left to pull this report (${CASE_TIME_BUDGET_MINUTES} minutes per case).`);
    }
    unlocked.push(cardId);
    // Only update if nobody else changed the attempt in between.
    const updated = await prisma.caseAttempt.updateMany({
      where: { id: attemptId, status: 'IN_PROGRESS', unlocked: attempt.unlocked },
      data: { unlocked: JSON.stringify(unlocked) },
    });
    if (updated.count === 0) throw new ServiceError('ATTEMPT_CHANGED', 409, 'The attempt changed; reload and try again.');
  }

  return { cardId, minutesUsed: minutesUsed(unlocked), table: evidenceFor(def, [cardId])[cardId] };
}

const answerSchema = z.strictObject({
  rootCauses: z.array(z.string().max(50)).max(10),
  links: z.record(z.string().max(50), z.array(z.string().max(50)).max(10)),
  action: z.string().max(50),
  justification: z.string().trim().min(1, 'Write one line explaining your choice.').max(200),
});

/** Score an attempt and reveal the answers. */
export async function submitAttempt(user: AuthUser, attemptId: string, body: unknown) {
  const userId = user.id;
  const attempt = await ownedAttempt(userId, attemptId);
  if (attempt.status !== 'IN_PROGRESS') throw new ServiceError('ATTEMPT_CLOSED', 409, 'This attempt has already been submitted.');
  await assertMayPlayCase(user, attempt.caseSlug);
  const def = requireCase(attempt.caseSlug);
  const input = answerSchema.parse(body);

  const causeIds = new Set(def.rootCauses.map(c => c.id));
  const unlocked = parseUnlocked(attempt.unlocked);
  if (input.rootCauses.some(id => !causeIds.has(id))) throw new ServiceError('UNKNOWN_CAUSE', 422, 'Unknown root cause.');
  if (!def.actions.some(a => a.id === input.action)) throw new ServiceError('UNKNOWN_ACTION', 422, 'Choose an action.');
  if (input.rootCauses.length === 0) throw new ServiceError('NO_CAUSE', 422, 'Choose at least one root cause.');

  const answer: CaseAnswer = {
    unlocked,
    rootCauses: [...new Set(input.rootCauses)],
    // Links only count for chosen causes and unlocked reports.
    links: Object.fromEntries(
      Object.entries(input.links)
        .filter(([cause]) => input.rootCauses.includes(cause))
        .map(([cause, cards]) => [cause, cards.filter(c => unlocked.includes(c))]),
    ),
    action: input.action,
    justification: input.justification,
  };
  const score = scoreCase(def, answer);

  await prisma.$transaction(async tx => {
    const updated = await tx.caseAttempt.updateMany({
      where: { id: attemptId, status: 'IN_PROGRESS' },
      data: {
        status: 'SUBMITTED',
        answer: JSON.stringify(answer),
        score: score.total,
        scoreDetail: JSON.stringify(score),
        submittedAt: new Date(),
      },
    });
    if (updated.count === 0) throw new ServiceError('ATTEMPT_CLOSED', 409, 'This attempt has already been submitted.');
    await recordServerEvent(tx, 'case_completed', userId, { case_id: attempt.caseSlug, rubric_band: scoreBand(score.total) });
  });

  return {
    score,
    reveal: def.reveal(caseRun(def)),
    rootCauses: def.rootCauses.map(c => ({ id: c.id, text: c.text, correct: c.correct, why: c.why, chosen: answer.rootCauses.includes(c.id) })),
    actions: def.actions.map(a => ({ id: a.id, text: a.text, rating: a.rating, why: a.why, chosen: a.id === answer.action })),
    keyReports: EVIDENCE_CARDS.filter(c => def.roles[c.id] === 'KEY').map(c => c.title),
  };
}
