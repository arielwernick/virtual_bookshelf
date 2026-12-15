import { describe, it, expect, vi } from 'vitest';

vi.mock('./SignupClient', () => ({ default: () => null }));

import { metadata } from './page';

describe('SignupPage metadata', () => {
  it('keeps the page out of search results', () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it('has its own description instead of the homepage one', () => {
    expect(metadata.description).toMatch(/create a free/i);
  });
});
