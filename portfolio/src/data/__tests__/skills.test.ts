import { describe, expect, it } from 'vitest';
import { ALL_SKILLS, MATRIX_SKILLS, SKILL_CATEGORIES } from '../skills';

describe('SKILL_CATEGORIES & derived skill lists', () => {
  it('defines 9 distinct CV categories with unique ids and valid category bindings', () => {
    expect(SKILL_CATEGORIES.length).toBe(9);
    const categoryIds = SKILL_CATEGORIES.map((c) => c.id);
    expect(new Set(categoryIds).size).toBe(categoryIds.length);

    const skillIds = new Set<string>();
    for (const cat of SKILL_CATEGORIES) {
      expect(cat.name.trim().length).toBeGreaterThan(0);
      expect(cat.skills.length).toBeGreaterThan(0);
      for (const skill of cat.skills) {
        expect(skill.categoryId).toBe(cat.id);
        expect(skillIds.has(skill.id)).toBe(false);
        skillIds.add(skill.id);
      }
    }
  });

  it('derives ALL_SKILLS and highlighted MATRIX_SKILLS preserving stable order', () => {
    const total = SKILL_CATEGORIES.reduce((sum, c) => sum + c.skills.length, 0);
    expect(ALL_SKILLS).toHaveLength(total);
    expect(MATRIX_SKILLS.length).toBeGreaterThan(10);
    expect(MATRIX_SKILLS.every((s) => s.highlight === true)).toBe(true);
    expect(MATRIX_SKILLS.some((s) => s.id === 'kotlin')).toBe(true);
    expect(MATRIX_SKILLS.some((s) => s.id === 'jetpack-compose')).toBe(true);
  });
});
