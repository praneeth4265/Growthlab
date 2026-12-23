// What someone can do before making an account: any two campaigns and any two
// cases, replayed as often as they like. An account is free and opens the rest.

export const GUEST_LIMIT = 2;

/** Whether a guest who has played `played` may open `slug`. */
export function guestMayPlay(played: Iterable<string>, slug: string): boolean {
  const used = new Set(played);
  return used.has(slug) || used.size < GUEST_LIMIT;
}
