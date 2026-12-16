import { describe, expect, it } from 'vitest';
import { displayName } from './user.service';

describe('displayName', () => {
  it('prefers our sign-up name, then the Google/Apple one, then the email', () => {
    expect(displayName({ fullName: ' Rana K ', name: 'Other' }, 'r@example.com')).toBe('Rana K');
    expect(displayName({ full_name: 'Rana' }, 'r@example.com')).toBe('Rana');
    expect(displayName({ fullName: '  ' }, 'rana@example.com')).toBe('rana');
    expect(displayName(null, null)).toBe('Customer');
  });

  it('ignores non-text values and caps the length', () => {
    expect(displayName({ fullName: { a: 1 } }, 'x@example.com')).toBe('x');
    expect(displayName({ fullName: 'a'.repeat(500) }, null)).toHaveLength(120);
  });
});
