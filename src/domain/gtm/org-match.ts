// ─── Institute name matching ─────────────────────────────────────────────────
// Matches a typed institute name to the AISHE list: normalise, then exact
// match, then token overlap. Weak matches go to a manual review queue.

const ABBREVIATIONS: Record<string, string> = {
  govt: 'government', gov: 'government', coll: 'college', clg: 'college', univ: 'university', uni: 'university',
  inst: 'institute', instt: 'institute', engg: 'engineering', engg_: 'engineering', tech: 'technology',
  mgmt: 'management', mgt: 'management', sci: 'science', comm: 'commerce', st: 'saint', dr: 'doctor',
  pvt: 'private', ltd: 'limited', intl: 'international', natl: 'national', '&': 'and',
};
const STOPWORDS = new Set(['the', 'of', 'and', 'for', 'in', 'at']);

export function normalizeOrgName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(w => ABBREVIATIONS[w] ?? w)
    .filter(w => !STOPWORDS.has(w))
    .join(' ');
}

function tokens(normalized: string): Set<string> {
  return new Set(normalized.split(' ').filter(Boolean));
}

/** Share of tokens two names have in common (Jaccard index). */
export function tokenSimilarity(a: string, b: string): number {
  const ta = tokens(a);
  const tb = tokens(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let common = 0;
  for (const t of ta) if (tb.has(t)) common++;
  return common / (ta.size + tb.size - common);
}

export interface OrgCandidate {
  id: string;
  normalizedName: string;
  state?: string | null;
}

export type MatchStatus = 'MATCHED' | 'REVIEW' | 'UNMATCHED';

export function matchOrganisation(typed: string, state: string | null, candidates: OrgCandidate[]): { status: MatchStatus; id: string | null; similarity: number } {
  const n = normalizeOrgName(typed);
  const exact = candidates.find(c => c.normalizedName === n && (!state || !c.state || c.state === state));
  if (exact) return { status: 'MATCHED', id: exact.id, similarity: 1 };

  let best: { id: string; similarity: number } | null = null;
  for (const c of candidates) {
    const sim = tokenSimilarity(n, c.normalizedName) * (state && c.state && c.state !== state ? 0.8 : 1);
    if (!best || sim > best.similarity) best = { id: c.id, similarity: sim };
  }
  if (best && best.similarity >= 0.85) return { status: 'MATCHED', id: best.id, similarity: best.similarity };
  if (best && best.similarity >= 0.6) return { status: 'REVIEW', id: best.id, similarity: best.similarity };
  return { status: 'UNMATCHED', id: null, similarity: best?.similarity ?? 0 };
}
