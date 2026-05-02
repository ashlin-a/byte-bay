import { describe, expect, it } from 'bun:test';
import { listEventsQuerySchema } from './audit-events.interfaces.js';

const VALID_UUID = '123e4567-e89b-12d3-a456-426614174000';

describe('listEventsQuerySchema', () => {
  it('accepts empty object and applies defaults', () => {
    const result = listEventsQuerySchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.limit).toBe(50);
      expect(result.data.offset).toBe(0);
    }
  });

  it('accepts valid fileId UUID', () => {
    expect(
      listEventsQuerySchema.safeParse({ fileId: VALID_UUID }).success,
    ).toBe(true);
  });

  it('rejects non-UUID fileId', () => {
    expect(
      listEventsQuerySchema.safeParse({ fileId: 'not-a-uuid' }).success,
    ).toBe(false);
  });

  it('accepts valid action string', () => {
    expect(
      listEventsQuerySchema.safeParse({ action: 'file.upload' }).success,
    ).toBe(true);
  });

  it('rejects action longer than 100 chars', () => {
    expect(
      listEventsQuerySchema.safeParse({ action: 'x'.repeat(101) }).success,
    ).toBe(false);
  });

  it('accepts valid ISO datetime for from', () => {
    expect(
      listEventsQuerySchema.safeParse({ from: '2024-01-01T00:00:00.000Z' })
        .success,
    ).toBe(true);
  });

  it('rejects invalid datetime for from', () => {
    expect(
      listEventsQuerySchema.safeParse({ from: 'not-a-date' }).success,
    ).toBe(false);
  });

  it('accepts valid ISO datetime for to', () => {
    expect(
      listEventsQuerySchema.safeParse({ to: '2024-12-31T23:59:59.000Z' })
        .success,
    ).toBe(true);
  });

  it('coerces string limit to number', () => {
    const result = listEventsQuerySchema.safeParse({ limit: '25' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.limit).toBe(25);
  });

  it('rejects limit=0 (min 1)', () => {
    expect(listEventsQuerySchema.safeParse({ limit: 0 }).success).toBe(false);
  });

  it('rejects limit=101 (max 100)', () => {
    expect(listEventsQuerySchema.safeParse({ limit: 101 }).success).toBe(false);
  });

  it('coerces string offset to number', () => {
    const result = listEventsQuerySchema.safeParse({ offset: '10' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.offset).toBe(10);
  });

  it('rejects negative offset', () => {
    expect(listEventsQuerySchema.safeParse({ offset: -1 }).success).toBe(false);
  });

  it('accepts all filters together', () => {
    expect(
      listEventsQuerySchema.safeParse({
        fileId: VALID_UUID,
        action: 'file.upload',
        from: '2024-01-01T00:00:00.000Z',
        to: '2024-12-31T23:59:59.000Z',
        limit: '10',
        offset: '5',
      }).success,
    ).toBe(true);
  });
});
