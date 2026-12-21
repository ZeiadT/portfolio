import { describe, it, expect, beforeEach } from 'vitest';
import { EditorialCardFaceRenderer } from '../EditorialCardFaceRenderer';
import type { CardSummonData, CardSummonTheme } from '../../CardSummonEngine';

describe('EditorialCardFaceRenderer', () => {
  let renderer: EditorialCardFaceRenderer;
  let container: HTMLElement;

  const mockData: CardSummonData = {
    name: 'Zeiad Mohammed',
    rarity: 'PORTFOLIO EDITION // 2026',
    stars: 5,
    role: 'Android Application Developer',
    imageSrc: '/profile.jpg',
    imageAlt: 'Zeiad Mohammed Profile Portrait',
    skillName: 'Clean Reactive Architecture',
    skillDescription: 'Engineers offline-first Android & KMP platforms with Kotlin Coroutines and Clean Architecture.',
    stats: {
      perf: 99,
      arch: 98,
      code: 95,
    },
  };

  const mockTheme: CardSummonTheme = {
    mode: 'light',
    primaryColor: '#1753CB',
    coreColor: '#FFFFFF',
    accentColor: '#94680F',
  };

  beforeEach(() => {
    renderer = new EditorialCardFaceRenderer();
    container = document.createElement('div');
  });

  it('has contract identifier "minimalist-editorial-luxury"', () => {
    expect(renderer.id).toBe('minimalist-editorial-luxury');
  });

  it('renders Atelier Mineral porcelain light card surface and dark obsidian peer classes on the container', () => {
    renderer.render(container, mockData, mockTheme);

    expect(container.classList.contains('bg-surface-1')).toBe(true);
    expect(container.classList.contains('text-ink-primary')).toBe(true);
    expect(container.classList.contains('border')).toBe(true);
    expect(container.classList.contains('border-border-subtle')).toBe(true);
    expect(container.classList.contains('relative')).toBe(true);
    expect(container.classList.contains('flex')).toBe(true);
    expect(container.classList.contains('flex-col')).toBe(true);
    expect(container.classList.contains('justify-between')).toBe(true);
    expect(container.classList.contains('p-4')).toBe(true);
    expect(container.classList.contains('sm:p-5')).toBe(true);
    expect(container.getAttribute('data-card-theme')).toBe('light');
    expect(container.style.backgroundColor.toUpperCase()).toBe('#FFFFFF');
    expect(container.style.color.toUpperCase()).toBe('#0F1319');

    renderer.render(container, mockData, { mode: 'dark' });
    expect(container.getAttribute('data-card-theme')).toBe('dark');
    expect(container.style.backgroundColor.toUpperCase()).toBe('#12161B');
    expect(container.style.color.toUpperCase()).toBe('#F1EFEB');
  });

  it('renders sleek monoline hairline border frame [data-summon-face-frame] with concentric radius', () => {
    renderer.render(container, mockData, mockTheme);

    const frame = container.querySelector<HTMLElement>('[data-summon-face-frame]');
    expect(frame).not.toBeNull();
    // Concentric radius: outer (24px) - margin (6px) = 18px
    expect(frame?.className).toContain('rounded-[18px]');
  });

  it('does NOT render the 4 corner crosshairs/stars (+) inside the hairline border frame', () => {
    renderer.render(container, mockData, mockTheme);

    const frame = container.querySelector<HTMLElement>('[data-summon-face-frame]');
    expect(frame).not.toBeNull();
    const plusSpans = Array.from(frame?.querySelectorAll('span') || []).filter(
      (s) => s.textContent?.trim() === '+'
    );
    expect(plusSpans).toHaveLength(0);
  });

  it('renders header with role on left in Studio Brass and stars on right filling position', () => {
    renderer.render(container, mockData, mockTheme);

    const header = container.querySelector<HTMLElement>('[data-summon-face-header]');
    expect(header).not.toBeNull();

    const role = header?.querySelector<HTMLElement>('[data-summon-face-role]');
    expect(role).not.toBeNull();
    expect(role?.textContent).toContain('Android Application Developer');
    expect(role?.style.color.toUpperCase()).toBe('#94680F');

    // Portfolio edition text should be replaced
    expect(header?.textContent).not.toContain('PORTFOLIO EDITION');

    // Stars should be on the right side in Studio Brass
    const stars = header?.querySelector<HTMLElement>('[data-summon-face-stars]');
    expect(stars).not.toBeNull();
    expect(stars?.textContent).toContain('★★★★★');
    expect(stars?.style.color.toUpperCase()).toBe('#94680F');

    // Previous right-side class badge should be removed
    const oldClassBadge = header?.querySelector<HTMLElement>('[data-summon-face-class]');
    expect(oldClassBadge).toBeNull();
  });

  it('renders rectangular portrait window with neutral 1px inset outline on the image, aspect-[4/3], and concentric radius', () => {
    renderer.render(container, mockData, mockTheme);

    const windowEl = container.querySelector<HTMLElement>('[data-summon-face-portrait-window]');
    expect(windowEl).not.toBeNull();
    // Concentric radius: outer (24px) - padding (16px) = 8px
    expect(windowEl?.className).toContain('rounded-[8px]');
    // Expanded vertical space: aspect-[4/3]
    expect(windowEl?.className).toContain('aspect-[4/3]');

    const avatar = windowEl?.querySelector<HTMLImageElement>('[data-summon-face-avatar]');
    expect(avatar).not.toBeNull();
    expect(avatar?.getAttribute('src')).toBe('/profile.jpg');
    expect(avatar?.getAttribute('alt')).toBe('Zeiad Mohammed Profile Portrait');
    expect(avatar?.className).toContain('grayscale');
    expect(avatar?.className).toContain('outline');
    expect(avatar?.className).toContain('outline-1');
    expect(avatar?.className).toContain('-outline-offset-1');
    expect(avatar?.className).toContain('outline-black/10');
    expect(avatar?.className).toContain('dark:outline-white/10');

    // Check overlays are removed
    expect(windowEl?.textContent).not.toContain('ACTIVE // CAIRO');
    expect(windowEl?.textContent).not.toContain('KOTLIN • COMPOSE • MVI');
  });

  it('renders unified boxed container for candidate identity and skills with Rare Edition badge', () => {
    renderer.render(container, mockData, mockTheme);

    const loreBox = container.querySelector<HTMLElement>('[data-summon-face-lore]');
    expect(loreBox).not.toBeNull();
    // Boxed styling with Atelier Mineral surface-2 token
    expect(loreBox?.className).toContain('rounded-[8px]');
    expect(loreBox?.className).toContain('border');
    expect(loreBox?.style.backgroundColor.toUpperCase()).toBe('#F1EFEB');

    const name = loreBox?.querySelector<HTMLElement>('[data-summon-face-name]');
    expect(name).not.toBeNull();
    expect(name?.textContent).toContain('Zeiad Mohammed');

    const rarityBadge = loreBox?.querySelector<HTMLElement>('[data-summon-face-rarity-badge]');
    expect(rarityBadge).not.toBeNull();
    expect(rarityBadge?.textContent?.toUpperCase()).toContain('RARE EDITION');
    expect(rarityBadge?.style.color.toUpperCase()).toBe('#94680F');

    // Clean Reactive Architecture removed from next to name
    expect(loreBox?.querySelector('[data-summon-face-skill-title]')).toBeNull();

    // Skills are inside the unified box
    const skills = loreBox?.querySelector<HTMLElement>('[data-summon-face-skills]');
    expect(skills).not.toBeNull();
  });

  it('renders skills with icons on single rows without descriptions or active/passive labels', () => {
    renderer.render(container, mockData, mockTheme);

    const skills = container.querySelector<HTMLElement>('[data-summon-face-skills]');
    expect(skills).not.toBeNull();

    // Check skills text
    expect(skills?.textContent).toContain('Reactive State Flow');
    expect(skills?.textContent).toContain('KMP Multiplatform Architecture');
    expect(skills?.textContent).toContain('Kinetic 60FPS UI & Motion');

    // Check each skill has an inline SVG icon
    const svgs = skills?.querySelectorAll('svg');
    expect(svgs?.length).toBe(3);

    // No description text
    expect(skills?.textContent).not.toContain('Streams unidirectional state');
    expect(skills?.textContent).not.toContain('Transmutes multiplatform');

    // No active/passive labels
    expect(skills?.textContent).not.toContain('[PASSIVE]');
    expect(skills?.textContent).not.toContain('[ACTIVE]');
    expect(skills?.textContent).not.toContain('[ULTIMATE]');
  });

  it('renders high-contrast monospace attribute stats tickers with increased title text size', () => {
    renderer.render(container, mockData, mockTheme);

    const stats = container.querySelector<HTMLElement>('[data-summon-face-stats]');
    expect(stats).not.toBeNull();

    const titles = stats?.querySelectorAll<HTMLElement>('[data-summon-stat-title]');
    expect(titles && titles.length === 3).toBe(true);
    expect(titles?.[0].className).toContain('text-[9px]');
    expect(titles?.[0].className).toContain('font-semibold');

    const perf = stats?.querySelector<HTMLElement>('[data-summon-stat-perf]');
    expect(perf).not.toBeNull();
    expect(perf?.textContent).toContain('99');

    const arch = stats?.querySelector<HTMLElement>('[data-summon-stat-arch]');
    expect(arch).not.toBeNull();
    expect(arch?.textContent).toContain('98');

    const code = stats?.querySelector<HTMLElement>('[data-summon-stat-code]');
    expect(code).not.toBeNull();
    expect(code?.textContent).toContain('95');
  });

  it('escapes user input strings to prevent XSS injection', () => {
    const maliciousData: CardSummonData = {
      name: '<script>alert("xss")</script>',
      rarity: '<img src=x onerror=alert(1)>',
      stars: 5,
      role: '<b>Hacker</b>',
      imageSrc: 'https://example.com/malicious.jpg',
      imageAlt: '" onmouseover="alert(1)',
      skillName: '<style>body{color:red}</style>',
      skillDescription: '<iframe src="evil.com"></iframe>',
    };

    renderer.render(container, maliciousData, mockTheme);

    expect(container.innerHTML).not.toContain('<script>');
    expect(container.innerHTML).not.toContain('<iframe');
    expect(container.innerHTML).toContain('&lt;script&gt;');
  });

  it('renders accreditation footer [data-summon-face-accreditation]', () => {
    renderer.render(container, mockData, mockTheme);

    const accreditation = container.querySelector<HTMLElement>('[data-summon-face-accreditation]');
    expect(accreditation).not.toBeNull();
    expect(accreditation?.textContent).toContain('ITI');
  });

  it('applies concentric border radius formula across nested containers (inner = outer - padding)', () => {
    renderer.render(container, mockData, mockTheme);

    // Frame: outer 24px - margin 6px = 18px
    const frame = container.querySelector<HTMLElement>('[data-summon-face-frame]');
    expect(frame?.className).toContain('rounded-[18px]');

    // Portrait: outer 24px - padding 16px = 8px
    const portrait = container.querySelector<HTMLElement>('[data-summon-face-portrait-window]');
    expect(portrait?.className).toContain('rounded-[8px]');

    // Stat cards: concentric inner radius
    const stats = container.querySelector<HTMLElement>('[data-summon-face-stats]');
    const statCard = stats?.firstElementChild as HTMLElement;
    expect(statCard?.className).toContain('rounded-[6px]');

    // Signal Cobalt & Studio Brass restrained accents (no rainbow sky/emerald tags)
    const skillsHtml = container.querySelector('[data-summon-face-skills]')?.innerHTML || '';
    expect(skillsHtml).not.toContain('text-sky-400');
    expect(skillsHtml).not.toContain('text-emerald-400');
  });

  it('switches cleanly to Dark mode Signal Cobalt (#77ABF7) and Studio Brass (#DEAF56) accents', () => {
    renderer.render(container, mockData, { mode: 'dark' });

    const role = container.querySelector<HTMLElement>('[data-summon-face-role]');
    const stars = container.querySelector<HTMLElement>('[data-summon-face-stars]');
    const dot = container.querySelector<HTMLElement>('[data-summon-face-indicator]');
    const loreBox = container.querySelector<HTMLElement>('[data-summon-face-lore]');

    expect(role?.style.color.toUpperCase()).toBe('#DEAF56');
    expect(stars?.style.color.toUpperCase()).toBe('#DEAF56');
    expect(dot?.style.backgroundColor.toUpperCase()).toBe('#77ABF7');
    expect(loreBox?.style.backgroundColor.toUpperCase()).toBe('#1B1F26');
  });
});
