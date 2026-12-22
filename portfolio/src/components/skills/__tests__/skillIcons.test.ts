import { describe, expect, it } from 'vitest';
import { getSkillIconSvg } from '../skillIcons';

describe('getSkillIconSvg', () => {
  it('returns crisp monochrome currentColor SVGs for known keys and falls back safely', () => {
    const kotlinSvg = getSkillIconSvg('kotlin');
    expect(kotlinSvg).toContain('<svg');
    expect(kotlinSvg).toContain('currentColor');
    expect(kotlinSvg).toContain('aria-hidden="true"');

    const fallbackSvg = getSkillIconSvg('non-existent-icon-key');
    expect(fallbackSvg).toContain('<svg');
    expect(fallbackSvg).toContain('currentColor');
  });

  it('supports optional custom className without injecting unsafe markup', () => {
    const svg = getSkillIconSvg('layers', 'w-5 h-5');
    expect(svg).toContain('w-5 h-5');
    expect(svg).not.toContain('<script');
  });
});
