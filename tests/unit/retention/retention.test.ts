import { describe, it, expect } from 'vitest';
import { istDayKey, weekStart, addDays } from '../../../src/domain/retention/days';
import { practiceStreak } from '../../../src/domain/retention/streak';
import { caseOfTheWeek } from '../../../src/domain/retention/case-of-the-week';
import { CASES } from '../../../src/domain/cases/catalogue';

describe('India calendar days', () => {
  it('rolls over at midnight IST, not UTC', () => {
    expect(istDayKey(new Date('2026-12-17T18:29:00Z'))).toBe('2026-12-17'); // 23:59 IST
    expect(istDayKey(new Date('2026-12-17T18:30:00Z'))).toBe('2026-12-18'); // 00:00 IST
  });

  it('starts weeks on Monday', () => {
    expect(weekStart('2026-12-18')).toBe('2026-12-14'); // Friday → Monday
    expect(weekStart('2026-12-14')).toBe('2026-12-14');
    expect(weekStart('2026-12-20')).toBe('2026-12-14'); // Sunday
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('practice streak', () => {
  // Friday 18 December 2026; that week runs Monday 14 to Sunday 20.
  const today = '2026-12-18';

  it('is zero with no practice', () => {
    expect(practiceStreak([], today)).toEqual({ days: 0, activeToday: false, restDayUsedThisWeek: false });
  });

  it('counts consecutive days ending today', () => {
    const s = practiceStreak(['2026-12-16', '2026-12-17', '2026-12-18'], today);
    expect(s.days).toBe(3);
    expect(s.activeToday).toBe(true);
    expect(s.restDayUsedThisWeek).toBe(false);
  });

  it('does not break when today has no practice yet', () => {
    expect(practiceStreak(['2026-12-16', '2026-12-17'], today).days).toBe(2);
  });

  it('allows one free rest day per week', () => {
    const s = practiceStreak(['2026-12-15', '2026-12-17', '2026-12-18'], today); // missed Wednesday 16
    expect(s.days).toBe(3);
    expect(s.restDayUsedThisWeek).toBe(true);
  });

  it('breaks on a second missed day in the same week', () => {
    expect(practiceStreak(['2026-12-14', '2026-12-17', '2026-12-18'], today).days).toBe(2); // missed 15 and 16
  });

  it('gives each week its own rest day', () => {
    // Missed Thursday 10 (last week) and Wednesday 16 (this week).
    const days = ['2026-12-09', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-17', '2026-12-18'];
    expect(practiceStreak(days, today).days).toBe(8);
  });

  it('ends when practice stopped two or more days ago', () => {
    expect(practiceStreak(['2026-12-10', '2026-12-11'], today).days).toBe(0);
  });
});

describe('case of the week', () => {
  it('is the same all week and rotates through every case', () => {
    expect(caseOfTheWeek('2026-12-14').slug).toBe(caseOfTheWeek('2026-12-20').slug);
    const seen = new Set<string>();
    for (let w = 0; w < CASES.length; w++) seen.add(caseOfTheWeek(addDays('2027-01-04', w * 7)).slug);
    expect(seen.size).toBe(CASES.length);
  });

  it('starts with the first case in the epoch week', () => {
    expect(caseOfTheWeek('2026-01-07')).toEqual({ slug: CASES[0].slug, weekStart: '2026-01-05' });
  });
});

describe('practice streak rest day flag', () => {
  it('ignores a skipped day that is not followed by earlier practice', () => {
    // Yesterday missed, nothing before it: no streak, so no rest day used.
    expect(practiceStreak(['2026-12-18'], '2026-12-18').restDayUsedThisWeek).toBe(false);
  });
});

describe('calendar arithmetic', () => {
  it('matches the platform calendar across leap years and centuries', () => {
    let key = '1999-12-25';
    let ms = Date.UTC(1999, 11, 25);
    for (let i = 0; i < 12000; i++) {
      expect(key).toBe(new Date(ms).toISOString().slice(0, 10));
      key = addDays(key, 1);
      ms += 86_400_000;
    }
  });
});
