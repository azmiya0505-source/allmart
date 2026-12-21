import { describe, expect, it } from 'vitest';
import { formatInrPaise } from './money';

describe('formatInrPaise', () => {
  it('formats whole rupees using Indian digit grouping', () => {
    expect(formatInrPaise(4250000)).toBe('₹42,500');
    expect(formatInrPaise(54500000)).toBe('₹5,45,000');
    expect(formatInrPaise(620000)).toBe('₹6,200');
  });

  it('includes paise when the amount has a fractional rupee', () => {
    expect(formatInrPaise(12550)).toBe('₹125.50');
  });

  it('formats zero correctly', () => {
    expect(formatInrPaise(0)).toBe('₹0');
  });
});
