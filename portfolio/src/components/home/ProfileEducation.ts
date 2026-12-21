import type { ProfileEducationEntry } from '@/domain/types';

/**
 * Escapes unsafe characters to prevent XSS injection.
 */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * ProfileEducationComponent
 * Renders an isolated editorial bento card presenting educational background,
 * academic degree, and study period with graceful fallbacks.
 */
export class ProfileEducationComponent {
  private educationList: ProfileEducationEntry[];
  private rootEl: HTMLElement | null = null;

  constructor(education?: ProfileEducationEntry | ProfileEducationEntry[]) {
    if (!education) {
      this.educationList = [
        {
          institution: 'University',
          degree: 'Computer Science',
          period: 'Present',
        },
      ];
    } else if (Array.isArray(education)) {
      if (education.length === 0) {
        this.educationList = [
          {
            institution: 'University',
            degree: 'Computer Science',
            period: 'Present',
          },
        ];
      } else {
        this.educationList = education;
      }
    } else {
      this.educationList = [education];
    }
  }

  public mount(container: HTMLElement): void {
    if (this.rootEl) {
      this.destroy();
    }

    const root = document.createElement('div');
    root.setAttribute('data-bento-education', 'true');
    root.className =
      'p-4 rounded-[24px] bg-surface-1 shadow-card flex flex-col justify-between h-full select-text group/education';

    const itemsHtml = this.educationList
      .map((entry) => {
        const institution =
          (entry.location || entry.institution)?.trim() || 'University';
        const degree =
          (entry.title || entry.degree)?.trim() || 'Computer Science';
        const period = entry.period?.trim() || 'Present';
        const field = (entry.track || entry.field)?.trim();
        const details = entry.details?.filter((d) => d && d.trim().length > 0);

        const logoHtml = entry.logo
          ? `<div data-education-logo-container class="w-10 h-10 sm:w-11 sm:h-11 rounded-[10px] bg-white p-1.5 flex items-center justify-center shrink-0 overflow-hidden outline outline-1 -outline-offset-1 outline-black/10 select-none" style="corner-shape: squircle;"><img data-education-logo src="${escapeHtml(entry.logo)}" alt="${escapeHtml(institution)} logo" class="w-full h-full object-contain select-none" /></div>`
          : '';

        return `
          <div data-education-item class="bg-surface-2 rounded-[8px] px-3 py-2 flex items-center gap-3">
            ${logoHtml}
            <div class="min-w-0 flex-1 flex flex-col justify-center">
              <div class="flex items-start justify-between gap-2.5">
                <div data-education-degree class="text-xs sm:text-sm font-semibold text-ink-primary leading-snug">${escapeHtml(degree)}</div>
                <span data-education-period class="text-right text-[10px] sm:text-[11px] font-mono tabular-nums font-medium text-ink-muted shrink-0 whitespace-nowrap">${escapeHtml(period)}</span>
              </div>
              <div class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs mt-0.5 sm:mt-1">
                ${field ? `<span data-education-field class="text-accent-text font-medium leading-tight">${escapeHtml(field)}</span>` : ''}
                ${field && institution ? `<span class="text-border-strong hidden sm:inline select-none" aria-hidden="true">•</span>` : ''}
                <span data-education-institution class="text-ink-secondary leading-tight">${escapeHtml(institution)}</span>
              </div>
              ${
                details && details.length > 0
                  ? `<ul data-education-details class="mt-1 space-y-0.5 text-xs text-ink-secondary list-disc list-inside">
                      ${details.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
                     </ul>`
                  : ''
              }
            </div>
          </div>
        `;
      })
      .join('');

    root.innerHTML = `
      <!-- Header with Graduation Cap Icon Badge -->
      <div class="flex items-center gap-2.5 mb-2.5">
        <div class="w-7 h-7 rounded-[8px] bg-surface-2 text-ink-secondary flex items-center justify-center shrink-0">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M22 10v6M2 10l10-5 10 5-10 5z" />
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 12v5c3 3 9 3 12 0v-5" />
          </svg>
        </div>
        <span class="uppercase font-mono tracking-[0.12em] text-xs font-semibold text-ink-muted">EDUCATION</span>
      </div>

      <!-- Inner Cards List (Compact, Non-Scrollable) -->
      <div data-education-list class="flex flex-col gap-2 select-text">
        ${itemsHtml}
      </div>
    `;

    container.appendChild(root);
    this.rootEl = root;
  }

  public destroy(): void {
    if (this.rootEl && this.rootEl.parentElement) {
      this.rootEl.parentElement.removeChild(this.rootEl);
    }
    this.rootEl = null;
  }
}

export { ProfileEducationComponent as ProfileEducation };
