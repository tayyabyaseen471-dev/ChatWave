import { describe, it, expect } from 'vitest';
import { initials, slugify, SLUG_RE, escapeLike } from './format.js';

describe('format helpers', () => {
  it('builds initials', () => {
    expect(initials('Sarah Jenkins')).toBe('SJ');
    expect(initials('Dev')).toBe('D');
    expect(initials('')).toBe('?');
  });
  it('slugifies workspace names to valid slugs', () => {
    expect(slugify('Acme Corp!')).toBe('acme-corp');
    expect(SLUG_RE.test(slugify('Acme Corp'))).toBe(true);
    expect(SLUG_RE.test('a')).toBe(false);
  });
  it('escapes LIKE wildcards for message search', () => {
    expect(escapeLike('50%_off')).toBe('50\\%\\_off');
  });
});
