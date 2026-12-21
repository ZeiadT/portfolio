import type { CardFaceRenderer } from './CardFaceRenderer';
import type { CardSummonData, CardSummonTheme } from '../CardSummonEngine';
import { getStudioPalette } from '@/data/studioPalettes';

function escapeHtml(value: string | undefined | null): string {
  if (!value) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * EditorialCardFaceRenderer
 *
 * Atelier Mineral Dual-Theme card face strategy:
 * - Clean porcelain Light primary surface (#FFFFFF) & obsidian Dark peer (#12161B)
 * - Disciplined 60/30/10 Signal Cobalt (#1753CB / #77ABF7) & Studio Brass (#94680F / #DEAF56) accents
 * - Concentric corner radii (24px outer -> 18px frame -> 8px panels -> 6px/4px inner chips)
 * - Neutral 1px inset outline on the portrait image (outline-black/10 dark:outline-white/10)
 */
export class EditorialCardFaceRenderer implements CardFaceRenderer {
  public readonly id = 'minimalist-editorial-luxury';

  public render(container: HTMLElement, data: CardSummonData, theme: CardSummonTheme = {}): void {
    const mode = theme.mode ?? 'light';
    const isDark = mode === 'dark';
    const palette = getStudioPalette(mode);
    const primaryColor = theme.primaryColor ?? (isDark ? palette.accentText : palette.accentSolid);
    const coreColor = theme.coreColor ?? (isDark ? palette.inkPrimary : '#FFFFFF');
    const brassColor = theme.accentColor ?? palette.foilBrass;

    const starCount = Math.max(0, Math.floor(data.stars || 5));
    const perf = data.stats?.perf ?? 99;
    const arch = data.stats?.arch ?? 98;
    const code = data.stats?.code ?? 95;

    const baseClasses = [
      'bg-surface-1',
      'border',
      'border-border-subtle',
      'relative',
      'flex',
      'flex-col',
      'justify-between',
      'p-4',
      'sm:p-5',
      'text-ink-primary',
      'font-sans',
      'h-full',
      'w-full',
      'rounded-3xl',
    ];
    for (const cls of baseClasses) {
      container.classList.add(cls);
    }
    container.classList.remove('bg-neutral-900', 'from-[#141419]', 'bg-[#030305]/95', 'text-white', 'border-white/15');
    container.setAttribute('data-card-theme', mode);
    container.style.backgroundColor = palette.surface1;
    container.style.color = palette.inkPrimary;
    container.style.borderColor = palette.cardPlate.outerBorder;

    const roleTitle = data.role || 'Mobile Developer';
    const stampBg = isDark ? 'rgba(18, 22, 27, 0.86)' : 'rgba(255, 255, 255, 0.88)';
    const badgeBg = isDark ? 'rgba(222, 175, 86, 0.12)' : 'rgba(148, 104, 15, 0.10)';
    const badgeBorder = isDark ? 'rgba(222, 175, 86, 0.35)' : 'rgba(148, 104, 15, 0.30)';
    const trackBg = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 19, 25, 0.10)';
    const vignette = isDark
      ? 'linear-gradient(to top, rgba(10, 12, 17, 0.78), transparent 55%, rgba(10, 12, 17, 0.22))'
      : 'linear-gradient(to top, rgba(15, 19, 25, 0.38), transparent 55%, rgba(15, 19, 25, 0.04))';

    container.innerHTML = `
      <!-- Monoline hairline border frame with concentric radius: 24px - 6px = 18px -->
      <div data-summon-face-frame class="absolute inset-0 pointer-events-none rounded-[18px] border m-1.5" style="border-color: ${palette.cardPlate.outerBorder};" aria-hidden="true"></div>

      <!-- Header block -->
      <div data-summon-face-header class="relative z-10 flex flex-col gap-1 w-full pt-0.5">
        <div class="flex items-center justify-between gap-2 w-full">
          <div class="flex items-center gap-1.5 min-w-0">
            <span data-summon-face-indicator style="background-color: ${primaryColor};" class="inline-block w-1.5 h-1.5 rounded-full shrink-0"></span>
            <span data-summon-face-role class="text-xs sm:text-sm font-mono tracking-widest uppercase font-bold truncate" style="color: ${brassColor};">
              ${escapeHtml(roleTitle)}
            </span>
          </div>

          <div class="flex items-center shrink-0">
            <span data-summon-face-stars class="text-xs sm:text-sm tracking-widest select-none" style="color: ${brassColor};">
              ${'★'.repeat(starCount)}
            </span>
          </div>
        </div>

        <div class="flex items-center justify-between text-[7px] sm:text-[8px] font-mono tracking-widest uppercase" style="color: ${palette.inkMuted};">
          <span>SPEC: 5x7 ARCHIVE</span>
          <span>LAT: 30.04° N // LON: 31.23° E</span>
        </div>
      </div>

      <!-- Rectangular portrait window (concentric radius: 24px - 16px = 8px) -->
      <div data-summon-face-portrait-window class="relative z-10 w-full aspect-[4/3] rounded-[8px] overflow-hidden group my-1 sm:my-1.5" style="background-color: ${palette.surface2};">
        <img data-summon-face-avatar src="${escapeHtml(data.imageSrc)}" alt="${escapeHtml(data.imageAlt)}" class="w-full h-full object-cover object-[center_20%] grayscale contrast-110 group-hover:grayscale-0 transition-[filter] duration-700 select-none relative z-10 outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10" />

        <div class="absolute inset-0 pointer-events-none z-20" style="background: ${vignette};"></div>

        <!-- Corner catalog stamp (concentric radius: 8px - 4px = 4px) -->
        <div class="absolute bottom-1 right-1 z-30 font-mono text-[7px] sm:text-[8px] tracking-wider uppercase select-none px-1.5 py-0.5 rounded-[4px] border backdrop-blur-sm" style="background-color: ${stampBg}; color: ${palette.inkPrimary}; border-color: ${palette.cardPlate.outerBorder};">
          INDEX: 01 // CV
        </div>
      </div>

      <!-- Unified Boxed Identity & Skills Container (concentric radius: 24px - 16px = 8px) -->
      <div data-summon-face-lore class="relative z-10 flex flex-col gap-2 w-full rounded-[8px] p-2.5 sm:p-3 border my-1" style="background-color: ${palette.surface2}; border-color: ${palette.cardPlate.chipBorder};">
        <div class="flex items-center justify-between gap-2 w-full">
          <h3 data-summon-face-name class="text-sm sm:text-base md:text-lg font-bold tracking-tight font-sans truncate" style="color: ${palette.inkPrimary};">
            ${escapeHtml(data.name)}
          </h3>
          <span data-summon-face-rarity-badge class="text-[8px] sm:text-[9px] font-mono tracking-wider font-semibold uppercase px-2 py-0.5 rounded-[4px] border shrink-0 select-none" style="color: ${brassColor}; background-color: ${badgeBg}; border-color: ${badgeBorder};">
            Rare Edition
          </span>
        </div>

        <div class="h-[1px] w-full opacity-50" style="background: linear-gradient(90deg, ${palette.cardPlate.outerBorder}, ${primaryColor}, transparent);" aria-hidden="true"></div>

        <div data-summon-face-skills class="flex flex-col gap-1.5 w-full">
          <div class="flex items-center justify-between gap-2 py-0.5">
            <div class="flex items-center gap-2 min-w-0">
              <svg class="w-3.5 h-3.5 shrink-0" style="color: ${brassColor};" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M2 12c2.5-4 5.5-4 8 0s5.5 4 8 0 5.5-4 8 0" />
                <circle cx="12" cy="12" r="2" fill="currentColor" />
              </svg>
              <span class="text-[9px] sm:text-[10px] font-mono font-medium tracking-wide truncate" style="color: ${palette.inkPrimary};">
                Reactive State Flow
              </span>
            </div>
            <span class="text-[7.5px] sm:text-[8px] font-mono shrink-0" style="color: ${palette.inkMuted};">COROUTINES</span>
          </div>

          <div class="flex items-center justify-between gap-2 py-0.5">
            <div class="flex items-center gap-2 min-w-0">
              <svg class="w-3.5 h-3.5 shrink-0" style="color: ${primaryColor};" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="2" y="7" width="9" height="10" rx="1.5" />
                <rect x="13" y="7" width="9" height="10" rx="1.5" />
                <path d="M7 7V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2" />
              </svg>
              <span class="text-[9px] sm:text-[10px] font-mono font-medium tracking-wide truncate" style="color: ${palette.inkPrimary};">
                KMP Multiplatform Architecture
              </span>
            </div>
            <span class="text-[7.5px] sm:text-[8px] font-mono shrink-0" style="color: ${palette.inkMuted};">SHARED</span>
          </div>

          <div class="flex items-center justify-between gap-2 py-0.5">
            <div class="flex items-center gap-2 min-w-0">
              <svg class="w-3.5 h-3.5 shrink-0" style="color: ${brassColor};" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
              <span class="text-[9px] sm:text-[10px] font-mono font-medium tracking-wide truncate" style="color: ${palette.inkPrimary};">
                Kinetic 60FPS UI & Motion
              </span>
            </div>
            <span class="text-[7.5px] sm:text-[8px] font-mono shrink-0" style="color: ${palette.inkMuted};">COMPOSE</span>
          </div>
        </div>
      </div>

      <!-- Attribute stats tickers (concentric rounded-[6px], tabular-nums) -->
      <div data-summon-face-stats class="relative z-10 grid grid-cols-3 gap-1.5 w-full font-mono text-center tabular-nums">
        <div class="flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-[6px] border" style="background-color: ${palette.surface2}; border-color: ${palette.cardPlate.chipBorder};">
          <span data-summon-stat-title class="text-[9px] sm:text-[10px] font-mono font-semibold tracking-wider" style="color: ${palette.inkMuted};">PERF // 60FPS</span>
          <span data-summon-stat-perf class="text-sm sm:text-base font-bold tracking-tight mt-1" style="color: ${palette.inkPrimary};">
            ${escapeHtml(String(perf))}
          </span>
          <div class="w-full h-1 sm:h-1.5 rounded-full mt-1.5 overflow-hidden" style="background-color: ${trackBg};">
            <div class="h-full" style="width: ${Math.min(100, Math.max(0, perf))}%; background-color: ${primaryColor};"></div>
          </div>
        </div>
        <div class="flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-[6px] border" style="background-color: ${palette.surface2}; border-color: ${palette.cardPlate.chipBorder};">
          <span data-summon-stat-title class="text-[9px] sm:text-[10px] font-mono font-semibold tracking-wider" style="color: ${palette.inkMuted};">ARCH // CLEAN</span>
          <span data-summon-stat-arch class="text-sm sm:text-base font-bold tracking-tight mt-1" style="color: ${palette.inkPrimary};">
            ${escapeHtml(String(arch))}
          </span>
          <div class="w-full h-1 sm:h-1.5 rounded-full mt-1.5 overflow-hidden" style="background-color: ${trackBg};">
            <div class="h-full" style="width: ${Math.min(100, Math.max(0, arch))}%; background-color: ${primaryColor};"></div>
          </div>
        </div>
        <div class="flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-[6px] border" style="background-color: ${palette.surface2}; border-color: ${palette.cardPlate.chipBorder};">
          <span data-summon-stat-title class="text-[9px] sm:text-[10px] font-mono font-semibold tracking-wider" style="color: ${palette.inkMuted};">CODE // KMP</span>
          <span data-summon-stat-code class="text-sm sm:text-base font-bold tracking-tight mt-1" style="color: ${palette.inkPrimary};">
            ${escapeHtml(String(code))}
          </span>
          <div class="w-full h-1 sm:h-1.5 rounded-full mt-1.5 overflow-hidden" style="background-color: ${trackBg};">
            <div class="h-full" style="width: ${Math.min(100, Math.max(0, code))}%; background-color: ${primaryColor};"></div>
          </div>
        </div>
      </div>

      <!-- Accreditation Footer -->
      <div data-summon-face-accreditation class="relative z-10 w-full text-center text-[7px] sm:text-[8px] font-mono tracking-widest uppercase border-t pt-1" style="color: ${palette.inkMuted}; border-color: ${palette.cardPlate.outerBorder};">
        BENHA UNIVERSITY B.SC. (CS) • ITI SMART VILLAGE 9-MONTH DIPLOMA • 2026
      </div>
    `;
    void coreColor;
  }
}
