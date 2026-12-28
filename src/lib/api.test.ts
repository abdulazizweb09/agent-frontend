import { describe, it, expect } from 'vitest';
import { apiError } from './api';

describe('apiError', () => {
  it('reads the detail message', () => {
    expect(apiError({ response: { data: { detail: 'Permission denied.' } } })).toBe('Permission denied.');
  });

  it('formats field errors', () => {
    expect(apiError({ response: { data: { email: ['Already exists.'], username: ['Required.'] } } }))
      .toBe('email: Already exists. · username: Required.');
  });

  it('handles network errors', () => {
    expect(apiError({ message: 'Network Error' })).toContain('Network error');
  });

  it('uses the fallback when no data is present', () => {
    expect(apiError({}, 'Fallback message')).toBe('Fallback message');
  });
});
