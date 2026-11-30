import { describe, expect, test } from 'bun:test';
import { POST } from '../../src/routes/api/ask/+server';

describe('Ask API booth sources', () => {
  test('accepts booth directory citations and sends them to the answer service', async () => {
    let called = false;
    const source = { n: 1, slug: 'alabfest-booth-0', title: 'Kreation', url: '/booths?q=Kreation', categoryLabel: 'ALABFest Booths', updatedDate: '', excerpt: 'Pins', text: 'Kreation sells pins.' };
    const request = new Request('http://localhost/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: 'What does Kreation sell?', sources: [source] }) });
    const platform = { env: { AI: { run: async () => { called = true; return { response: 'Pins [1]' }; } } } };
    const response = await POST({ request, platform } as unknown as Parameters<typeof POST>[0]);
    expect(response.status).toBe(200);
    expect(called).toBe(true);
  });
});
