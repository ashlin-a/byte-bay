import { describe, expect, it } from 'bun:test';
import { signInSchema, signUpSchema } from './auth.interfaces.js';

describe('signUpSchema', () => {
  const valid = {
    name: 'Alice',
    email: 'alice@example.com',
    password: 'password123',
  };

  it('accepts valid input', () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects empty name', () => {
    expect(signUpSchema.safeParse({ ...valid, name: '' }).success).toBe(false);
  });

  it('rejects invalid email', () => {
    expect(
      signUpSchema.safeParse({ ...valid, email: 'not-an-email' }).success,
    ).toBe(false);
  });

  it('rejects password shorter than 8 chars', () => {
    expect(
      signUpSchema.safeParse({ ...valid, password: 'short' }).success,
    ).toBe(false);
  });

  it('rejects missing required fields', () => {
    expect(signUpSchema.safeParse({}).success).toBe(false);
  });

  it('strips unknown fields', () => {
    const result = signUpSchema.safeParse({ ...valid, extra: 'field' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect('extra' in result.data).toBe(false);
    }
  });
});

describe('signInSchema', () => {
  const valid = { email: 'alice@example.com', password: 'anypassword' };

  it('accepts valid input', () => {
    expect(signInSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects invalid email', () => {
    expect(signInSchema.safeParse({ ...valid, email: 'bad' }).success).toBe(
      false,
    );
  });

  it('rejects empty password', () => {
    expect(signInSchema.safeParse({ ...valid, password: '' }).success).toBe(
      false,
    );
  });

  it('rejects missing email', () => {
    expect(signInSchema.safeParse({ password: 'pass' }).success).toBe(false);
  });
});
