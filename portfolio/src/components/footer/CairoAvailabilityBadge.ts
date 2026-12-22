export interface CairoAvailabilityBadgeOptions {
  nowProvider?: () => Date;
  refreshIntervalMs?: number;
}

const DEFAULT_REFRESH_MS = 30_000;

/**
 * Live Africa/Cairo status pill ('Available' 09:00..22:59, 'Recharging' 23:00..08:59).
 */
export class CairoAvailabilityBadge {
  private readonly nowProvider: () => Date;
  private readonly refreshIntervalMs: number;
  private readonly formatter: Intl.DateTimeFormat;

  private rootEl: HTMLElement | null = null;
  private dotEl: HTMLElement | null = null;
  private timeEl: HTMLElement | null = null;
  private statusEl: HTMLElement | null = null;
  private intervalId: number | null = null;

  constructor(options: CairoAvailabilityBadgeOptions = {}) {
    this.nowProvider = options.nowProvider ?? (() => new Date());
    this.refreshIntervalMs = options.refreshIntervalMs ?? DEFAULT_REFRESH_MS;
    this.formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Cairo',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }

  public mount(container: HTMLElement): void {
    this.destroy();

    const root = document.createElement('div');
    root.setAttribute('data-cairo-badge', 'true');
    root.className =
      'inline-flex items-center gap-2 rounded-full bg-surface-2/90 shadow-control px-3 py-1.5 text-xs text-ink-secondary select-none';

    const dot = document.createElement('span');
    dot.setAttribute('aria-hidden', 'true');
    dot.className = 'h-2 w-2 rounded-full shrink-0';

    const cityLabel = document.createElement('span');
    cityLabel.textContent = 'Cairo';

    const sep1 = document.createElement('span');
    sep1.setAttribute('aria-hidden', 'true');
    sep1.className = 'text-ink-muted/60';
    sep1.textContent = '·';

    const timeEl = document.createElement('span');
    timeEl.setAttribute('data-cairo-time', 'true');
    timeEl.className = 'font-mono tabular-nums font-medium text-ink-primary';

    const sep2 = document.createElement('span');
    sep2.setAttribute('aria-hidden', 'true');
    sep2.className = 'text-ink-muted/60';
    sep2.textContent = '·';

    const statusEl = document.createElement('span');
    statusEl.setAttribute('data-cairo-status', 'true');
    statusEl.className = 'font-medium';

    root.append(dot, cityLabel, sep1, timeEl, sep2, statusEl);
    container.appendChild(root);

    this.rootEl = root;
    this.dotEl = dot;
    this.timeEl = timeEl;
    this.statusEl = statusEl;

    this.updateDisplay();
    if (typeof window !== 'undefined') {
      this.intervalId = window.setInterval(() => this.updateDisplay(), this.refreshIntervalMs);
    }
  }

  public destroy(): void {
    if (this.intervalId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.rootEl?.parentElement) {
      this.rootEl.parentElement.removeChild(this.rootEl);
    }
    this.rootEl = null;
    this.dotEl = null;
    this.timeEl = null;
    this.statusEl = null;
  }

  private updateDisplay(): void {
    if (!this.timeEl || !this.statusEl || !this.dotEl) return;

    const now = this.nowProvider();
    const parts = this.formatter.formatToParts(now);
    const rawHour = parts.find((p) => p.type === 'hour')?.value ?? '00';
    const rawMinute = parts.find((p) => p.type === 'minute')?.value ?? '00';
    const numericHour = Number.parseInt(rawHour, 10) % 24;
    const isAvailable = numericHour >= 9 && numericHour <= 22;

    this.timeEl.textContent = `${String(numericHour).padStart(2, '0')}:${rawMinute}`;
    this.statusEl.textContent = isAvailable ? 'Available' : 'Recharging';
    this.statusEl.className = isAvailable
      ? 'font-medium text-signal-live'
      : 'font-medium text-ink-muted';
    this.dotEl.className = isAvailable
      ? 'h-2 w-2 rounded-full shrink-0 bg-signal-live'
      : 'h-2 w-2 rounded-full shrink-0 bg-ink-muted/60';
  }
}
