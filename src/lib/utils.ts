import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateId(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 32);
}

export function generateSimulationSeed(): string {
  const chars = '0123456789abcdef';
  let seed = '';
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  for (const byte of array) {
    seed += chars[byte % 16];
  }
  return seed;
}
