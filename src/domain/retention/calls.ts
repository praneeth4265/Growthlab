// The guess made before each day runs: will it make money or lose money? It is
// for the player's own judgement, so it earns no points and changes no score.

export type Guess = 'MADE' | 'LOST';

interface Call { dayNumber: number; guess?: string | null }
interface Outcome { dayNumber: number; profit: number | null }

/** Whether the guess for a day was right. Null when nothing was guessed or no store result exists (ads paused). */
export function callFor(day: Outcome, decisions: readonly Call[]): { guess: Guess; right: boolean } | null {
  // A decision made on day n is the one that runs day n + 1.
  const guess = decisions.find(d => d.dayNumber === day.dayNumber - 1)?.guess;
  if ((guess !== 'MADE' && guess !== 'LOST') || day.profit === null) return null;
  return { guess, right: (guess === 'MADE') === (day.profit > 0) };
}

export function countCalls(days: readonly Outcome[], decisions: readonly Call[]): { right: number; of: number } {
  const calls = days.map(d => callFor(d, decisions)).filter(c => c !== null);
  return { right: calls.filter(c => c.right).length, of: calls.length };
}
