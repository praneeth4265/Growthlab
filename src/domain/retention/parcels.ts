/** Round numbers of orders one drawn parcel can stand for. */
const SIZES = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

export interface Parcels {
  /** Orders per parcel. */
  each: number;
  /** One entry per parcel, true when it came back. Returns are spread through the row. */
  back: boolean[];
}

/** A day's orders as a row of at most `max` parcels. Up to `max` orders, every parcel is one real order. */
export function toParcels(orders: number, returned: number, max = 20): Parcels {
  if (orders <= 0) return { each: 1, back: [] };
  const each = SIZES.find(n => Math.ceil(orders / n) <= max) ?? Math.ceil(orders / max);
  const n = Math.ceil(orders / each);
  // Never hide a return, and never draw everything as returned when something was delivered.
  const red = returned <= 0 ? 0 : Math.max(1, Math.min(Math.round(returned / each), returned < orders && n > 1 ? n - 1 : n));
  return { each, back: Array.from({ length: n }, (_, i) => Math.floor(((i + 1) * red) / n) > Math.floor((i * red) / n)) };
}
