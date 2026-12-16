import { describe, expect, it } from 'vitest';
import { can } from './index';
describe('document permissions', () => {
  it('restricts destructive actions to owner', () => {
    expect(can('OWNER', 'manage')).toBe(true);
    expect(can('EDITOR', 'manage')).toBe(false);
  });
  it('allows commenters to discuss but not edit', () => {
    expect(can('COMMENTER', 'comment')).toBe(true);
    expect(can('COMMENTER', 'edit')).toBe(false);
  });
  it('only lets viewers read', () => {
    expect(can('VIEWER', 'read')).toBe(true);
    expect(can('VIEWER', 'comment')).toBe(false);
  });
});
