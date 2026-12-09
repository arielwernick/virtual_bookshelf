import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@vercel/og', () => ({
  ImageResponse: class MockImageResponse {
    async arrayBuffer() {
      return new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]).buffer;
    }
  },
}));

vi.mock('@/lib/db/queries', () => ({
  getPublicShelvesByUserId: vi.fn().mockResolvedValue([]),
  getItemsByShelfId: vi.fn().mockResolvedValue([]),
  getShelfByShareToken: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/lib/utils/env', () => ({
  getDemoUserId: vi.fn().mockReturnValue(undefined),
  getDemoShelfToken: vi.fn().mockReturnValue(undefined),
}));

import { GET } from './route';

describe('GET /api/og/landing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns buffered PNG with Content-Length, long CDN cache, and versioned ETag (#422)', async () => {
    const res = await GET(new Request('https://virtualbookshelf.app/api/og/landing?v=2'));

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/png');
    expect(res.headers.get('content-length')).toBe('8');
    expect(res.headers.get('cache-control')).toContain('s-maxage=86400');
    expect(res.headers.get('cache-control')).toContain('stale-while-revalidate=604800');
    expect(res.headers.get('etag')).toMatch(/^W\/"landing-v2-/);
  });

  it('returns 304 Not Modified when ETag matches', async () => {
    const first = await GET(new Request('https://virtualbookshelf.app/api/og/landing?v=2'));
    const etag = first.headers.get('etag')!;

    const second = await GET(
      new Request('https://virtualbookshelf.app/api/og/landing?v=2', {
        headers: { 'if-none-match': etag },
      })
    );

    expect(second.status).toBe(304);
    expect(second.headers.get('cache-control')).toContain('s-maxage=86400');
  });
});
