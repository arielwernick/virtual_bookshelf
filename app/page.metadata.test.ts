import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/db/queries', () => ({
  getShelfByShareToken: vi.fn(),
  getItemsByShelfId: vi.fn(),
  getShelvesWithItems: vi.fn(),
}));

vi.mock('next/font/google', () => ({
  Geist: () => ({ variable: 'font-geist-sans' }),
  Geist_Mono: () => ({ variable: 'font-geist-mono' }),
}));

import { metadata as homeMetadata } from './page';
import { metadata as layoutMetadata } from './layout';
import { HOME_TITLE, HOME_DESCRIPTION } from '@/lib/constants/siteMetadata';

describe('homepage metadata (#427)', () => {
  it('uses the search title and description', () => {
    expect(homeMetadata.title).toEqual({ absolute: HOME_TITLE });
    expect(homeMetadata.description).toBe(HOME_DESCRIPTION);
  });

  it('keeps the title and description short enough for Google to show whole', () => {
    expect(HOME_TITLE.length).toBeLessThanOrEqual(65);
    expect(HOME_DESCRIPTION.length).toBeLessThanOrEqual(160);
  });

  it('keeps the self-referential canonical', () => {
    expect(homeMetadata.alternates?.canonical).toBe('/');
  });

  it('leaves openGraph to the layout so the OG image is kept', () => {
    expect(homeMetadata.openGraph).toBeUndefined();
    expect(layoutMetadata.openGraph).toMatchObject({
      title: HOME_TITLE,
      description: HOME_DESCRIPTION,
    });
    expect(layoutMetadata.twitter).toMatchObject({ title: HOME_TITLE, description: HOME_DESCRIPTION });
  });

  it('keeps the subpage title template', () => {
    expect(layoutMetadata.title).toEqual({ default: HOME_TITLE, template: '%s | Virtual Bookshelf' });
  });
});
