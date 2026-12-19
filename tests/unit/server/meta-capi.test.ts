import { describe, it, expect } from 'vitest';
import { buildCapiBody, sha256 } from '../../../src/server/meta-capi';

describe('Conversions API payload', () => {
  it('shares the event_id, hashes the external id and sends no values', () => {
    const body = buildCapiBody({
      eventName: 'DemoCompleted',
      eventId: '7f9c1d7e-1a2b-4c3d-8e9f-0a1b2c3d4e5f',
      eventTime: new Date('2026-12-18T10:00:00Z'),
      sourceUrl: 'https://example.test/demo',
      ip: '203.0.113.7',
      userAgent: 'Mozilla/5.0',
      fbp: 'fb.1.1700000000000.123',
      externalId: 'anon-123',
    }, 'TEST123');
    const event = body.data[0];
    expect(event.event_id).toBe('7f9c1d7e-1a2b-4c3d-8e9f-0a1b2c3d4e5f');
    expect(event.event_time).toBe(1797588000);
    expect(event.action_source).toBe('website');
    expect(event.user_data).toEqual({
      client_ip_address: '203.0.113.7',
      client_user_agent: 'Mozilla/5.0',
      fbp: 'fb.1.1700000000000.123',
      external_id: [sha256('anon-123')],
    });
    expect(JSON.stringify(body)).not.toMatch(/custom_data|value|currency|anon-123/);
    expect(body.test_event_code).toBe('TEST123');
  });

  it('omits the test code in production', () => {
    expect('test_event_code' in buildCapiBody({ eventName: 'X', eventId: 'e', eventTime: new Date() })).toBe(false);
  });
});
