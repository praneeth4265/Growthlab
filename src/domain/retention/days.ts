// ─── Calendar days in India time ─────────────────────────────────────────────
// Streaks and the case of the week use India Standard Time (UTC+05:30, no
// daylight saving). Day keys are "YYYY-MM-DD". Callers pass moments in; nothing
// here reads the clock or constructs dates. Day numbers count from 1970-01-01
// using the civil-calendar algorithm (Howard Hinnant, "chrono-compatible
// low-level date algorithms").

const IST_OFFSET_MS = 330 * 60_000;
const DAY_MS = 86_400_000;

function daysFromCivil(y: number, m: number, d: number): number {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

function civilFromDays(z: number): [number, number, number] {
  const zz = z + 719468;
  const era = Math.floor(zz / 146097);
  const doe = zz - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  return [yoe + era * 400 + (m <= 2 ? 1 : 0), m, d];
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

function toKey(dayNumber: number): string {
  const [y, m, d] = civilFromDays(dayNumber);
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
}

function toDayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return daysFromCivil(y, m, d);
}

/** The India calendar day a moment falls on, as "YYYY-MM-DD". */
export function istDayKey(moment: Date): string {
  return toKey(Math.floor((moment.getTime() + IST_OFFSET_MS) / DAY_MS));
}

export function addDays(key: string, days: number): string {
  return toKey(toDayNumber(key) + days);
}

/** The Monday that starts the week containing this day. */
export function weekStart(key: string): string {
  const n = toDayNumber(key);
  const mondayIndex = (((n + 3) % 7) + 7) % 7; // 1970-01-01 was a Thursday (index 3)
  return toKey(n - mondayIndex);
}

export function daysBetween(fromKey: string, toKeyValue: string): number {
  return toDayNumber(toKeyValue) - toDayNumber(fromKey);
}
