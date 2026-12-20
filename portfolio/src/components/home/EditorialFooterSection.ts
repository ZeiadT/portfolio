import type { Engine, ProfileData } from '@/domain/types';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatCairoTime(): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Cairo',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    const now = new Date();
    const hh = String(now.getUTCHours()).padStart(2, '0');
    const mm = String(now.getUTCMinutes()).padStart(2, '0');
    return `${hh}:${mm} UTC`;
  }
}

export interface EditorialFooterSectionOptions {
  profile: ProfileData;
  onScrollTop?: () => void;
}

/**
 * EditorialFooterSection (Zone 5)
 * Closing Finale Monolith (28px independent surface) with live Cairo telemetry clock,
 * primary Signal Cobalt mailto CTA, copy-email keycap with contextual copy->check morph,
 * resume link, social colophon, and reduced-motion-aware back-to-top button.
 */
export class EditorialFooterSection implements Engine {
  public readonly id = 'editorial-footer';

  private readonly profile: ProfileData;
  private readonly onScrollTop?: () => void;

  private rootEl: HTMLElement | null = null;
  private clockEl: HTMLElement | null = null;
  private copyBtn: HTMLButtonElement | null = null;
  private copyIconEl: HTMLElement | null = null;
  private checkIconEl: HTMLElement | null = null;
  private backToTopBtn: HTMLButtonElement | null = null;

  private clockIntervalId: number | null = null;
  private copyTimeoutId: number | null = null;
  private copyHandler: (() => void) | null = null;
  private backToTopHandler: (() => void) | null = null;

  constructor(options: EditorialFooterSectionOptions) {
    this.profile = options.profile;
    this.onScrollTop = options.onScrollTop;
  }

  public mount(container: HTMLElement): void {
    this.destroy();

    const email = this.profile.contact.email;
    const safeResumeUrl = this.profile.resumeUrl || '#';

    const root = document.createElement('div');
    root.className = 'w-full max-w-[85rem] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16 select-text';

    const socialLinksHtml = this.profile.links
      .map(
        (link) => `
          <a
            href="${escapeHtml(link.url)}"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="${escapeHtml(link.ariaLabel || link.label)}"
            class="text-xs font-mono text-ink-secondary hover:text-ink-primary transition-colors duration-150 ease-out"
          >${escapeHtml(link.label)}</a>
        `
      )
      .join('');

    root.innerHTML = `
      <div
        data-footer-monolith
        class="rounded-[28px] bg-surface-1 p-7 sm:p-10 lg:p-12 shadow-card flex flex-col gap-7"
      >
        <!-- Telemetry Status Badge -->
        <div class="inline-flex items-center gap-2.5 self-start rounded-full bg-surface-2 border border-border-subtle px-3.5 py-1.5 text-[11px] font-mono uppercase tracking-[0.12em] text-ink-secondary select-none">
          <span class="relative flex h-2 w-2 shrink-0" aria-hidden="true">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-signal-live opacity-75"></span>
            <span class="relative inline-flex rounded-full h-2 w-2 bg-signal-live"></span>
          </span>
          <span>AVAILABLE FOR ENGINEERING ROLES · CAIRO</span>
          <span class="text-border-strong" aria-hidden="true">|</span>
          <span data-footer-clock class="text-ink-primary font-semibold tabular-nums">${escapeHtml(formatCairoTime())}</span>
        </div>

        <!-- Display Headline -->
        <h2 class="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-ink-primary leading-[1.12] text-balance max-w-[22ch]">
          Let’s engineer reliable mobile software that feels effortless.
        </h2>

        <!-- Action Cluster -->
        <div class="flex flex-wrap items-center gap-3">
          <a
            data-footer-mailto
            href="mailto:${escapeHtml(email)}"
            class="inline-flex items-center justify-center gap-2 bg-accent-solid hover:bg-accent-hover text-white rounded-[12px] min-h-[44px] pl-5 pr-4 text-sm font-medium shadow-control active:scale-[0.96] transition-[background-color,transform] duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] select-none"
          >
            <span>Send an Email</span>
            <span aria-hidden="true">↗</span>
          </a>

          <button
            type="button"
            data-footer-copy-email
            aria-label="Copy email address"
            class="inline-flex items-center justify-center gap-2.5 bg-surface-2 hover:bg-surface-3 text-ink-primary rounded-[12px] min-h-[44px] pl-4 pr-3.5 text-sm font-mono shadow-control hover:shadow-control-hover active:scale-[0.96] transition-[background-color,box-shadow,transform] duration-150 ease-out cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] select-none"
          >
            <span>Copy Email</span>
            <span class="relative inline-flex items-center justify-center w-4 h-4 shrink-0" aria-hidden="true">
              <svg
                data-icon-copy
                xmlns="http://www.w3.org/2000/svg"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="absolute inset-0 scale-100 opacity-100 blur-0 transition-[transform,opacity,filter] duration-200 ease-out"
              >
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
              </svg>
              <svg
                data-icon-check
                xmlns="http://www.w3.org/2000/svg"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="absolute inset-0 text-accent-text scale-[0.25] opacity-0 blur-[4px] transition-[transform,opacity,filter] duration-200 ease-out"
              >
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
            </span>
          </button>

          <a
            data-footer-resume
            href="${escapeHtml(safeResumeUrl)}"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center justify-center gap-2 bg-surface-2 hover:bg-surface-3 text-ink-primary rounded-[12px] min-h-[44px] pl-4 pr-3.5 text-sm font-mono shadow-control hover:shadow-control-hover active:scale-[0.96] transition-[background-color,box-shadow,transform] duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] select-none"
          >
            <span>View Resume</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>

        <!-- Colophon Divider -->
        <div class="border-t border-border-subtle mt-3 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div class="flex items-center gap-3 text-xs font-mono text-ink-muted">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="text-ink-primary shrink-0"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="18" height="18" rx="5"></rect>
              <path d="M8 9h8l-8 6h8"></path>
            </svg>
            <span>© 2026 Zeiad Mohammed · Mobile &amp; Systems Engineer</span>
          </div>

          <div class="flex items-center gap-5">
            <nav class="flex items-center gap-4" aria-label="Social links">
              ${socialLinksHtml}
            </nav>
            <button
              type="button"
              data-footer-back-to-top
              aria-label="Back to top"
              class="inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-full bg-surface-2 hover:bg-surface-3 text-ink-primary shadow-control hover:shadow-control-hover active:scale-[0.96] transition-[background-color,box-shadow,transform] duration-150 ease-out cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] shrink-0"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <line x1="12" y1="19" x2="12" y2="5"></line>
                <polyline points="5 12 12 5 19 12"></polyline>
              </svg>
            </button>
          </div>
        </div>
      </div>
    `;

    this.rootEl = root;
    this.clockEl = root.querySelector<HTMLElement>('[data-footer-clock]');
    this.copyBtn = root.querySelector<HTMLButtonElement>('button[data-footer-copy-email]');
    this.copyIconEl = root.querySelector<HTMLElement>('[data-icon-copy]');
    this.checkIconEl = root.querySelector<HTMLElement>('[data-icon-check]');
    this.backToTopBtn = root.querySelector<HTMLButtonElement>('button[data-footer-back-to-top]');

    // Start Cairo clock update interval (30s)
    this.clockIntervalId = window.setInterval(() => {
      if (this.clockEl) {
        this.clockEl.textContent = formatCairoTime();
      }
    }, 30_000);

    // Copy email handler with safe clipboard fallback & contextual icon morph
    if (this.copyBtn) {
      this.copyHandler = () => {
        void this.handleCopyEmail(email);
      };
      this.copyBtn.addEventListener('click', this.copyHandler);
    }

    // Back to top handler respecting prefers-reduced-motion
    if (this.backToTopBtn) {
      this.backToTopHandler = () => {
        const prefersReducedMotion =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (typeof window.scrollTo === 'function') {
          window.scrollTo({
            top: 0,
            behavior: prefersReducedMotion ? 'auto' : 'smooth',
          });
        }
        this.onScrollTop?.();
      };
      this.backToTopBtn.addEventListener('click', this.backToTopHandler);
    }

    container.appendChild(root);
  }

  private async handleCopyEmail(email: string): Promise<void> {
    const copied = await this.writeClipboard(email);
    if (!copied || !this.rootEl) {
      return;
    }

    if (this.copyTimeoutId !== null) {
      window.clearTimeout(this.copyTimeoutId);
      this.copyTimeoutId = null;
    }

    this.setCopiedVisual(true);
    this.copyTimeoutId = window.setTimeout(() => {
      this.setCopiedVisual(false);
      this.copyTimeoutId = null;
    }, 1500);
  }

  private setCopiedVisual(copied: boolean): void {
    if (!this.copyIconEl || !this.checkIconEl) return;

    if (copied) {
      this.copyIconEl.classList.remove('scale-100', 'opacity-100', 'blur-0');
      this.copyIconEl.classList.add('scale-[0.25]', 'opacity-0', 'blur-[4px]');
      this.checkIconEl.classList.remove('scale-[0.25]', 'opacity-0', 'blur-[4px]');
      this.checkIconEl.classList.add('scale-100', 'opacity-100', 'blur-0');
    } else {
      this.copyIconEl.classList.remove('scale-[0.25]', 'opacity-0', 'blur-[4px]');
      this.copyIconEl.classList.add('scale-100', 'opacity-100', 'blur-0');
      this.checkIconEl.classList.remove('scale-100', 'opacity-100', 'blur-0');
      this.checkIconEl.classList.add('scale-[0.25]', 'opacity-0', 'blur-[4px]');
    }
  }

  private async writeClipboard(text: string): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      return false;
    }
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  public destroy(): void {
    if (this.clockIntervalId !== null) {
      window.clearInterval(this.clockIntervalId);
      this.clockIntervalId = null;
    }

    if (this.copyTimeoutId !== null) {
      window.clearTimeout(this.copyTimeoutId);
      this.copyTimeoutId = null;
    }

    if (this.copyBtn && this.copyHandler) {
      this.copyBtn.removeEventListener('click', this.copyHandler);
      this.copyHandler = null;
    }

    if (this.backToTopBtn && this.backToTopHandler) {
      this.backToTopBtn.removeEventListener('click', this.backToTopHandler);
      this.backToTopHandler = null;
    }

    if (this.rootEl) {
      this.rootEl.remove();
      this.rootEl = null;
    }

    this.clockEl = null;
    this.copyBtn = null;
    this.copyIconEl = null;
    this.checkIconEl = null;
    this.backToTopBtn = null;
  }
}
