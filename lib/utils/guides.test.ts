/**
 * @vitest-environment node
 */
import { describe, it, expect } from 'vitest';
import { getAllGuides, getGuide, parseGuide } from './guides';

function createGuideMarkdown(overrides: Record<string, string> = {}, body = '## Steps\n\n1. Do it') {
  const fields: Record<string, string> = {
    question: 'How do you do it?',
    description: 'A description.',
    answer: 'Like this.',
    updated: '2026-11-05',
    ...overrides,
  };
  const lines = Object.entries(fields).map(([key, value]) => `${key}: ${value}`);
  return `---\n${lines.join('\n')}\nshelf:\n  token: abc123\n  label: A shelf\nfaq:\n  - q: A question?\n    a: An answer.\n---\n\n${body}\n`;
}

describe('parseGuide', () => {
  it('parses frontmatter and body', () => {
    const guide = parseGuide('my-guide', createGuideMarkdown());

    expect(guide).toMatchObject({
      slug: 'my-guide',
      question: 'How do you do it?',
      answer: 'Like this.',
      shelf: { token: 'abc123', label: 'A shelf' },
      faq: [{ q: 'A question?', a: 'An answer.' }],
    });
    expect(guide.updated).toEqual(new Date('2026-11-05'));
    expect(guide.body).toContain('## Steps');
  });

  it('allows a guide with no FAQ', () => {
    const raw = createGuideMarkdown().replace('faq:\n  - q: A question?\n    a: An answer.\n', '');

    expect(parseGuide('my-guide', raw).faq).toEqual([]);
  });

  it('rejects a missing required field', () => {
    const raw = createGuideMarkdown().replace('answer: Like this.\n', '');

    expect(() => parseGuide('my-guide', raw)).toThrow('missing "answer"');
  });

  it('rejects an invalid date', () => {
    expect(() => parseGuide('my-guide', createGuideMarkdown({ updated: 'soon' }))).toThrow('invalid "updated"');
  });

  it('rejects a shelf token that is unsafe in a URL', () => {
    const raw = createGuideMarkdown().replace('token: abc123', 'token: "../admin?x=1"');

    expect(() => parseGuide('my-guide', raw)).toThrow('invalid shelf token');
  });

  it.each(['Bad Slug', 'javascript:alert(1)', '../secret', 'UPPER', 'a"onmouseover=x'])(
    'rejects a file name that is unsafe in a URL: %s',
    (slug) => {
      expect(() => parseGuide(slug, createGuideMarkdown())).toThrow(/file name/);
    }
  );

  it('rejects an empty body', () => {
    expect(() => parseGuide('my-guide', createGuideMarkdown({}, ''))).toThrow('no body');
  });

  it('parses optional demoVideo frontmatter (#420)', () => {
    const raw = createGuideMarkdown().replace(
      'faq:\n',
      'demoVideo:\n  src: /videos/mcp-build.mp4\n  poster: /videos/mcp-build-poster.jpg\n  caption: Watch Claude build it.\n  ariaLabel: Demo clip\nfaq:\n'
    );

    expect(parseGuide('my-guide', raw).demoVideo).toEqual({
      src: '/videos/mcp-build.mp4',
      poster: '/videos/mcp-build-poster.jpg',
      caption: 'Watch Claude build it.',
      ariaLabel: 'Demo clip',
    });
  });
});

describe('getGuide', () => {
  it('returns null for an unknown slug', () => {
    expect(getGuide('no-such-guide')).toBeNull();
  });

  it.each(['../../package', '..%2Fsecret', 'UPPER', 'a/b', ''])('rejects the unsafe slug %j', (slug) => {
    expect(getGuide(slug)).toBeNull();
  });
});

describe('shipped guides', () => {
  it('all parse, and can each be found by slug', () => {
    const guides = getAllGuides();

    expect(guides.length).toBeGreaterThan(0);
    for (const guide of guides) {
      expect(getGuide(guide.slug)?.question).toBe(guide.question);
    }
  });

  it('keeps titles short enough for search results', () => {
    const brandSuffix = ' | Virtual Bookshelf';

    for (const guide of getAllGuides()) {
      expect((guide.question + brandSuffix).length).toBeLessThanOrEqual(70);
    }
  });

  it('uses the Claude-built Buffett shelf and CLIP-01 demo in the AI agent guide (#420)', () => {
    const aiGuide = getGuide('how-to-have-an-ai-agent-build-your-bookshelf');

    expect(aiGuide?.shelf).toEqual({
      token: 'R2ZTYTgG',
      label: 'Remembering Warren Buffett',
    });
    expect(aiGuide?.demoVideo?.src).toBe('/videos/mcp-build.mp4');
    expect(aiGuide?.demoVideo?.poster).toBe('/videos/mcp-build-poster.jpg');
  });

  it('links the create-a-shelf guide to the pages it compares and its example shelf (#429)', () => {
    const guide = getGuide('how-to-create-a-virtual-bookshelf');

    expect(guide?.shelf.token).toBe('sHmumUYi');
    for (const href of [
      '/import',
      '/embed-anywhere',
      '/goodreads-alternative',
      '/best-virtual-bookshelf-apps',
      '/s/summer-reading-list-2026-sHmumUYi',
    ]) {
      expect(guide?.body).toContain(`](${href})`);
    }
    expect(guide?.faq.length).toBeGreaterThan(0);
  });
});
