import { describe, it, expect } from 'vitest';
import { parseStudioShelfInput } from './studioLink';

describe('parseStudioShelfInput', () => {
  describe('Accepted links', () => {
    it.each([
      ['https://virtualbookshelf.app/s/my-books-Xk9mP2vL', 'my-books-Xk9mP2vL'],
      ['virtualbookshelf.app/s/my-books-Xk9mP2vL', 'my-books-Xk9mP2vL'],
      ['https://virtualbookshelf.app/s/my-books-Xk9mP2vL?view=spines&style=twilight', 'my-books-Xk9mP2vL'],
      ['https://virtualbookshelf.app/s/my-books-Xk9mP2vL#top', 'my-books-Xk9mP2vL'],
      ['http://localhost:3000/s/Xk9mP2vL', 'Xk9mP2vL'],
      ['/embed/Xk9mP2vL', 'Xk9mP2vL'],
      ['https://virtualbookshelf.app/studio/my-books-Xk9mP2vL', 'my-books-Xk9mP2vL'],
      ['my-books-Xk9mP2vL', 'my-books-Xk9mP2vL'],
      ['  Xk9mP2vL  ', 'Xk9mP2vL'],
    ])('parses %s', (input, expected) => {
      expect(parseStudioShelfInput(input)).toBe(expected);
    });
  });

  describe('Rejected input', () => {
    it.each([
      [''],
      ['   '],
      ['https://virtualbookshelf.app/dashboard'],
      ['https://example.com/some/page'],
      ['example.com'],
      ['not a link'],
      ['/s/%E0%A4%A'],
    ])('rejects %j', (input) => {
      expect(parseStudioShelfInput(input)).toBeNull();
    });
  });
});
