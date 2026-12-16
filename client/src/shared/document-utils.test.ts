import { describe, it, expect } from 'vitest';
import { countWords, folderDepth } from './document-utils';
describe('document helpers', () => {
  it('counts words across lines and repeated whitespace', () => {
    expect(countWords('  Привет,\n  общий мир! ')).toBe(3);
    expect(countWords('')).toBe(0);
  });
  it('limits nesting traversal for a cycle', () => {
    expect(
      folderDepth('a', [
        { id: 'a', parentId: 'b' },
        { id: 'b', parentId: 'a' },
      ]),
    ).toBe(2);
  });
  it('counts parent levels', () => {
    expect(
      folderDepth('c', [
        { id: 'a' },
        { id: 'b', parentId: 'a' },
        { id: 'c', parentId: 'b' },
      ]),
    ).toBe(2);
  });
});
