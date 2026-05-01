import { describe, expect, it } from 'bun:test';
import { updateMeSchema } from './users.interfaces.js';

describe('updateMeSchema', () => {
  it('accepts empty object (all fields optional)', () => {
    expect(updateMeSchema.safeParse({}).success).toBe(true);
  });

  it('accepts name only', () => {
    expect(updateMeSchema.safeParse({ name: 'Alice' }).success).toBe(true);
  });

  it('accepts image only', () => {
    expect(
      updateMeSchema.safeParse({ image: 'https://example.com/avatar.png' })
        .success,
    ).toBe(true);
  });

  it('accepts both name and image', () => {
    expect(
      updateMeSchema.safeParse({
        name: 'Alice',
        image: 'https://example.com/avatar.png',
      }).success,
    ).toBe(true);
  });

  it('rejects empty string name', () => {
    expect(updateMeSchema.safeParse({ name: '' }).success).toBe(false);
  });
});
