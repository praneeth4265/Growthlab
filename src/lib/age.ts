/**
 * Whether someone born on `dob` ("YYYY-MM-DD") is 18 or older on `today`.
 * Runs in the browser only: the date of birth is never sent or stored, only
 * the yes/no answer.
 */
export function isAdultFromDob(dob: string, today: Date): boolean | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const birth = new Date(Date.UTC(y, mo - 1, d));
  if (birth.getUTCMonth() !== mo - 1 || birth.getUTCDate() !== d) return null; // e.g. 31 February
  const ty = today.getFullYear();
  const tm = today.getMonth() + 1;
  const td = today.getDate();
  if (y > ty || y < ty - 130) return null;
  let age = ty - y;
  if (tm < mo || (tm === mo && td < d)) age--;
  return age >= 18;
}
