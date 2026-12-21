import { describe, it, expect } from 'vitest';
import nextConfig from './next.config';

async function headersFor(source: string) {
  const rules = (await nextConfig.headers?.()) ?? [];
  return rules.find((rule) => rule.source === source)?.headers ?? [];
}

describe('next.config headers', () => {
  it('sends X-Robots-Tag: noindex on every /api/og/ route', async () => {
    expect(await headersFor('/api/og/:path*')).toContainEqual({
      key: 'X-Robots-Tag',
      value: 'noindex',
    });
  });

  it('does not send noindex on shelf pages or embeds', async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const others = rules.filter((rule) => rule.source !== '/api/og/:path*');
    for (const rule of others) {
      expect(rule.headers.map((h) => h.key)).not.toContain('X-Robots-Tag');
    }
  });
});

describe('next.config redirects', () => {
  it('sends the rolled-back /booktok-bookshelf page home with a temporary redirect', async () => {
    const rules = (await nextConfig.redirects?.()) ?? [];
    expect(rules).toContainEqual({
      source: '/booktok-bookshelf',
      destination: '/',
      permanent: false,
    });
  });
});
