import { describe, expect, test } from 'bun:test';
import { ASK_GEARY_ENABLED } from '../../src/lib/event-config';
import { POST } from '../../src/routes/api/ask/+server';

describe('Ask API booth sources', () => {
  test('respects ASK_GEARY_ENABLED and accepts booth directory citations when enabled', async () => {
    let called = false;
    const source = { n: 1, slug: 'alabfest-booth-0', title: 'Kreation', url: '/booths?q=Kreation', categoryLabel: 'ALABFest Booths', updatedDate: '', excerpt: 'Pins', text: 'Kreation sells pins.' };
    const request = new Request('http://localhost/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: 'What does Kreation sell?', sources: [source] }) });
    const platform = { env: { AI: { run: async () => { called = true; return { response: 'Pins [1]' }; } } } };
    const response = await POST({ request, platform } as unknown as Parameters<typeof POST>[0]);
    if (ASK_GEARY_ENABLED) {
      expect(response.status).toBe(200);
      expect(called).toBe(true);
    } else {
      expect(response.status).toBe(503);
      expect(called).toBe(false);
    }
  });
});
