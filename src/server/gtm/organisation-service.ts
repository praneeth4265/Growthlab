import { z } from 'zod';
import { prisma } from '../db';
import { ServiceError } from '../http-errors';
import { matchOrganisation, normalizeOrgName } from '../../domain/gtm/org-match';
import { automationsEnabled, enqueue } from './outbox';

export const ORG_KINDS = ['INSTITUTE', 'COMPANY'] as const;

/** Typeahead: up to 10 organisations whose name contains every typed word. */
export async function searchOrganisations(q: string, kind: (typeof ORG_KINDS)[number]) {
  const words = normalizeOrgName(q).split(' ').filter(w => w.length >= 2).slice(0, 4);
  if (words.length === 0) return [];
  return prisma.organisation.findMany({
    where: { kind, AND: words.map(w => ({ normalizedName: { contains: w } })) },
    select: { id: true, name: true, state: true, district: true },
    orderBy: [{ source: 'asc' }, { name: 'asc' }],
    take: 10,
  });
}

function domainOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const host = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.toLowerCase().replace(/^www\./, '');
    return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) ? host : null;
  } catch {
    return null;
  }
}

export const setOrganisationSchema = z.union([
  z.strictObject({ organisationId: z.string().min(1).max(40) }),
  z.strictObject({
    kind: z.enum(ORG_KINDS),
    name: z.string().trim().min(3, 'Enter the full name.').max(160),
    state: z.string().trim().max(60).optional(),
    website: z.string().trim().max(200).optional(),
  }),
  z.strictObject({ clear: z.literal(true) }),
]);

/** Ask the enrichment workflow to describe an organisation once (organisation data only). */
async function requestEnrichment(orgId: string) {
  if (!automationsEnabled()) return;
  const org = await prisma.organisation.findUniqueOrThrow({ where: { id: orgId } });
  if (org.enrichedAt) return;
  const pending = await prisma.outboxMessage.count({ where: { topic: 'organisation.enrich', status: 'PENDING', payload: { contains: `"organisationId":"${orgId}"` } } });
  if (pending > 0) return;
  await enqueue(prisma, 'organisation.enrich', {
    organisationId: org.id, kind: org.kind, name: org.name, state: org.state, district: org.district, website: org.website,
  });
}

export async function setUserOrganisation(userId: string, body: unknown) {
  const input = setOrganisationSchema.parse(body);
  if ('clear' in input) {
    await prisma.user.update({ where: { id: userId }, data: { organisationId: null } });
    return { organisation: null };
  }

  let orgId: string;
  if ('organisationId' in input) {
    const org = await prisma.organisation.findUnique({ where: { id: input.organisationId } });
    if (!org) throw new ServiceError('ORG_NOT_FOUND', 404, 'That organisation was not found.');
    orgId = org.id;
  } else {
    const normalizedName = normalizeOrgName(input.name);
    const longest = normalizedName.split(' ').sort((a, b) => b.length - a.length)[0] ?? normalizedName;
    const candidates = await prisma.organisation.findMany({
      where: { kind: input.kind, normalizedName: { contains: longest } },
      select: { id: true, normalizedName: true, state: true },
      take: 200,
    });
    const match = matchOrganisation(input.name, input.state ?? null, candidates);
    if (match.status === 'MATCHED' && match.id) {
      orgId = match.id;
    } else {
      // Not in the list: keep what the person typed; weak matches wait for a human look.
      const created = await prisma.organisation.create({
        data: {
          kind: input.kind, name: input.name, normalizedName, state: input.state || null, website: domainOf(input.website),
          source: 'USER', matchStatus: match.status === 'REVIEW' ? 'REVIEW' : 'UNMATCHED',
        },
      });
      orgId = created.id;
    }
  }

  await prisma.user.update({ where: { id: userId }, data: { organisationId: orgId } });
  await requestEnrichment(orgId);
  const org = await prisma.organisation.findUniqueOrThrow({ where: { id: orgId }, select: { id: true, name: true, kind: true } });
  return { organisation: org };
}

/** Enrichment results posted back by n8n. Short, flat values only. */
export const enrichmentSchema = z.strictObject({
  organisationId: z.string().min(1).max(40),
  website: z.string().max(200).optional(),
  enrichment: z.record(
    z.string().regex(/^[a-z_]{1,40}$/),
    z.union([z.string().max(300), z.number(), z.boolean(), z.array(z.string().max(80)).max(20), z.null()]),
  ).refine(o => Object.keys(o).length <= 25, 'Too many fields.'),
});

export async function saveEnrichment(body: unknown) {
  const input = enrichmentSchema.parse(body);
  const updated = await prisma.organisation.updateMany({
    where: { id: input.organisationId },
    data: {
      enrichment: JSON.stringify(input.enrichment),
      enrichedAt: new Date(),
      ...(input.website ? { website: domainOf(input.website) } : {}),
    },
  });
  if (updated.count === 0) throw new ServiceError('ORG_NOT_FOUND', 404, 'Unknown organisation.');
}
