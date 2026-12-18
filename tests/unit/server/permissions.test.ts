import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getServerSessionMock } = vi.hoisted(() => ({
  getServerSessionMock: vi.fn(),
}));

vi.mock('next-auth', () => ({
  getServerSession: getServerSessionMock,
}));

vi.mock('../../../src/server/auth', () => ({
  authOptions: {},
}));

import { requireAuthUser } from '../../../src/server/permissions';

describe('requireAuthUser', () => {
  beforeEach(() => {
    getServerSessionMock.mockReset();
  });

  it('rejects campaign operations when no user is signed in', async () => {
    getServerSessionMock.mockResolvedValue(null);

    await expect(requireAuthUser()).rejects.toThrow('UNAUTHORIZED');
  });
});
