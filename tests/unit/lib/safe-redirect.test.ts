import { describe, it, expect } from 'vitest';
import { safeCallbackPath } from '../../../src/lib/safe-redirect';

describe('safeCallbackPath', () => {
  it('returns a same-site path', () => {
    expect(safeCallbackPath('?callbackUrl=/play/fashion-launch')).toBe('/play/fashion-launch');
    expect(safeCallbackPath('?callbackUrl=%2Fcases%2Fcpm-jumped')).toBe('/cases/cpm-jumped');
  });

  it('falls back to the dashboard for anything else', () => {
    expect(safeCallbackPath('')).toBe('/dashboard');
    expect(safeCallbackPath('?callbackUrl=https://evil.example')).toBe('/dashboard');
    expect(safeCallbackPath('?callbackUrl=//evil.example/x')).toBe('/dashboard');
    expect(safeCallbackPath('?callbackUrl=/%5Cevil.example')).toBe('/dashboard'); // encoded backslash
    expect(safeCallbackPath('?callbackUrl=javascript:alert(1)')).toBe('/dashboard');
  });

  it('rejects control characters, which browsers drop from addresses', () => {
    // "/<tab>/evil.example" is "//evil.example" to a browser.
    for (const c of ['%09', '%0A', '%0D', '%00', '%7F']) expect(safeCallbackPath(`?callbackUrl=/${c}/evil.example`), c).toBe('/dashboard');
    expect(safeCallbackPath('?callbackUrl=/cases?a=1%23top')).toBe('/cases?a=1#top');
  });
});
