import type { ProjectMetric } from '@/domain/types';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * ProjectMetrics Component
 * Renders salient telemetry and performance metric dial cards
 * in a dark-glass responsive grid.
 */
export class ProjectMetrics {
  private rootEl: HTMLElement | null = null;

  public render(metrics: ProjectMetric[] = []): HTMLElement {
    this.destroy();

    const root = document.createElement('section');
    root.setAttribute('data-project-metrics', 'true');
    root.setAttribute('role', 'region');
    root.setAttribute('aria-label', 'Key project telemetry metrics');
    root.className = 'w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 select-text';

    if (!metrics || metrics.length === 0) {
      this.rootEl = root;
      return root;
    }

    const cardsHtml = metrics
      .map((metric) => {
        const detailHtml = metric.detail
          ? `<p data-metric-detail class="text-xs text-ink-secondary font-sans mt-2.5 leading-relaxed line-clamp-2 text-pretty">${escapeHtml(
              metric.detail
            )}</p>`
          : '';

        return `
        <article
          data-metric-card
          class="group relative p-4 sm:p-5 rounded-[12px] bg-surface-2 border border-border-subtle hover:border-border-strong shadow-control transition-[border-color,background-color] duration-200 ease-out flex flex-col justify-between overflow-hidden"
        >
          <div>
            <span
              data-metric-label
              class="text-[11px] font-mono font-medium tracking-wider uppercase text-ink-muted block truncate"
            >
              ${escapeHtml(metric.label)}
            </span>
            <div
              data-metric-value
              class="text-2xl sm:text-3xl font-bold font-mono tracking-tight text-ink-primary mt-1.5 tabular-nums"
            >
              ${escapeHtml(metric.value)}
            </div>
          </div>

          ${detailHtml}
        </article>
      `;
      })
      .join('');

    root.innerHTML = cardsHtml;
    this.rootEl = root;
    return root;
  }

  public destroy(): void {
    if (this.rootEl) {
      this.rootEl.remove();
      this.rootEl = null;
    }
  }
}
