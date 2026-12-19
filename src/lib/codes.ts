import { randomBytes } from 'crypto';

// Letters and digits without look-alikes (0/O, 1/I/L).
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** A random code for batch joins and invite links. Server only (uses crypto). */
export function randomCode(length: number): string {
  return Array.from(randomBytes(length), b => ALPHABET[b % ALPHABET.length]).join('');
}

export const BATCH_CODE = /^[A-HJ-NP-Z2-9]{6}$/;
export const INVITE_CODE = /^[A-HJ-NP-Z2-9]{8}$/;
