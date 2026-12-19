import { describe, it, expect } from 'vitest';
import { isAdultFromDob } from '../../../src/lib/age';
import { parseFirstTouch, readFirstTouch } from '../../../src/lib/first-touch';
import { parseConsent, serializeConsent, readCookie, CONSENT_VERSION } from '../../../src/lib/consent';
import { EVENT_NAMES, sanitizeProps, isClientEvent, scoreBand } from '../../../src/lib/tracking/events';

describe('isAdultFromDob', () => {
  const today = new Date(2026, 11, 18); // 18 December 2026, local time
  it('turns 18 on the birthday, not the day before', () => {
    expect(isAdultFromDob('2008-12-18', today)).toBe(true);
    expect(isAdultFromDob('2008-12-19', today)).toBe(false);
    expect(isAdultFromDob('1990-01-01', today)).toBe(true);
  });
  it('rejects impossible dates', () => {
    expect(isAdultFromDob('2001-02-31', today)).toBeNull();
    expect(isAdultFromDob('18/12/2000', today)).toBeNull();
    expect(isAdultFromDob('2030-01-01', today)).toBeNull();
  });
});

describe('first touch', () => {
  const at = new Date('2026-12-18T10:00:00Z');
  it('keeps campaign parameters and the referring site', () => {
    const ft = parseFirstTouch(new URL('https://x.test/demo?utm_source=meta&utm_campaign=launch_wk1&ref=AB12CD'), 'https://l.example.com/path', at);
    expect(ft).toEqual({ landing: '/demo', at: at.toISOString(), utm_source: 'meta', utm_campaign: 'launch_wk1', ref: 'AB12CD', referrerHost: 'l.example.com' });
    expect(readFirstTouch(encodeURIComponent(JSON.stringify(ft)))).toEqual(ft);
  });
  it('drops values that could carry personal data or markup', () => {
    const ft = parseFirstTouch(new URL('https://x.test/?utm_source=a%40b.com&utm_medium=%3Cscript%3E'), null, at);
    expect(ft.utm_source).toBeUndefined();
    expect(ft.utm_medium).toBeUndefined();
  });
  it('rejects a tampered cookie', () => {
    expect(readFirstTouch('not-json')).toBeNull();
    expect(readFirstTouch(encodeURIComponent('{"utm_source":"x"}'))).toBeNull();
  });
});

describe('consent cookie', () => {
  it('round-trips and treats anything but true as off', () => {
    const c = { version: CONSENT_VERSION, analytics: true, ads: false, at: '2026-12-18T10:00:00.000Z' };
    expect(parseConsent(serializeConsent(c))).toEqual(c);
    expect(parseConsent(encodeURIComponent(JSON.stringify({ ...c, ads: 'yes' })))?.ads).toBe(false);
  });
  it('asks again after the notice changes', () => {
    expect(parseConsent(encodeURIComponent(JSON.stringify({ version: 'old', analytics: true, ads: true })))).toBeNull();
  });
  it('reads a cookie by name', () => {
    expect(readCookie('a=1; alr_consent=xyz; b=2', 'alr_consent')).toBe('xyz');
    expect(readCookie('a=1', 'alr_consent')).toBeUndefined();
  });
});

describe('event catalogue', () => {
  it('has 15 snake_case names of 40 characters or fewer', () => {
    expect(EVENT_NAMES).toHaveLength(15);
    for (const n of EVENT_NAMES) expect(n).toMatch(/^[a-z][a-z_]{0,39}$/);
  });
  it('keeps only allowed, plain parameters', () => {
    expect(sanitizeProps('case_completed', { case_id: 'cpm-jumped', rubric_band: '70_84', email: 'a@b.com', score: 82 }))
      .toEqual({ case_id: 'cpm-jumped', rubric_band: '70_84' });
    expect(sanitizeProps('sign_up', { method: 'someone@example.com' })).toEqual({});
  });
  it('lets the browser report only its own events', () => {
    expect(isClientEvent('demo_completed')).toBe(true);
    expect(isClientEvent('sign_up')).toBe(false);
  });
  it('bands scores', () => {
    expect([100, 85, 84, 70, 69, 50, 49, 0].map(scoreBand)).toEqual(['85_100', '85_100', '70_84', '70_84', '50_69', '50_69', '0_49', '0_49']);
  });
});

describe('first-touch cookie as set by the proxy', () => {
  it('reads back what Next writes', async () => {
    const { NextResponse } = await import('next/server');
    const ft = parseFirstTouch(new URL('https://x.test/?utm_source=meta'), null, new Date('2026-12-18T10:00:00Z'));
    const res = NextResponse.next();
    res.cookies.set('alr_ft', JSON.stringify(ft));
    const header = res.headers.get('set-cookie')!;
    const raw = header.split(';')[0].slice('alr_ft='.length);
    expect(readFirstTouch(raw)).toEqual(ft);
  });
});
