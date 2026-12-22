import { describe, expect, it } from 'vitest';
import { EXPERIENCE_ENTRIES } from '../experience';

describe('EXPERIENCE_ENTRIES', () => {
  it('contains chronological work experience entries with required fields', () => {
    expect(EXPERIENCE_ENTRIES.length).toBeGreaterThanOrEqual(2);
    const ids = EXPERIENCE_ENTRIES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const entry of EXPERIENCE_ENTRIES) {
      expect(entry.id.trim().length).toBeGreaterThan(0);
      expect(entry.role.trim().length).toBeGreaterThan(0);
      expect(entry.company.trim().length).toBeGreaterThan(0);
      expect(entry.location.trim().length).toBeGreaterThan(0);
      expect(entry.period.trim().length).toBeGreaterThan(0);
      expect(entry.summary.trim().length).toBeGreaterThan(0);
      expect(entry.highlights.length).toBeGreaterThan(0);
      expect(entry.techTags.length).toBeGreaterThan(0);
    }
  });

  it('includes Arkedia and Military Service entries in earliest-to-latest order', () => {
    expect(EXPERIENCE_ENTRIES[0].company).toBe('Arkedia');
    expect(EXPERIENCE_ENTRIES[0].period).toContain('2025');
    expect(EXPERIENCE_ENTRIES[1].company).toContain('Military Service');
    expect(EXPERIENCE_ENTRIES[1].metric).toEqual({
      label: 'Startup Boost',
      value: '80%',
    });
  });
});
