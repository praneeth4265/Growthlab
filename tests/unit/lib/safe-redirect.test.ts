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
});
