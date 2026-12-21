import type { ProfileContact } from '@/domain/types';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

const COPY_REST_CLASSES = ['opacity-100', 'blur-0', 'scale-100'];
const COPY_HIDDEN_CLASSES = ['opacity-0', 'blur-[4px]', 'scale-[0.25]'];
const FAST_IN_CLASSES = ['duration-200', 'ease-out'];
const SLOW_OUT_CLASSES = ['duration-700', 'ease-in-out'];

/**
 * ProfileContactComponent
 * Renders secondary click-to-copy keycaps for phone and email with contextual
 * copy->check cross-fade micro-interaction, plus the Hero's sole Signal Cobalt primary CTA (View Resume).
 */
export class ProfileContactComponent {
  private contact: ProfileContact;
  private resumeUrl: string;
  private rootEl: HTMLElement | null = null;
  private phoneBtn: HTMLButtonElement | null = null;
  private emailBtn: HTMLButtonElement | null = null;
  private phoneCopyIcon: SVGElement | null = null;
  private phoneCheckIcon: SVGElement | null = null;
  private emailCopyIcon: SVGElement | null = null;
  private emailCheckIcon: SVGElement | null = null;
  private phoneTimeout: ReturnType<typeof setTimeout> | null = null;
  private emailTimeout: ReturnType<typeof setTimeout> | null = null;
  private phoneClickHandler: (() => void) | null = null;
  private emailClickHandler: (() => void) | null = null;

  constructor(contact: ProfileContact, resumeUrl: string = '/resume.pdf') {
    this.contact = contact;
    this.resumeUrl = resumeUrl || '/resume.pdf';
  }

  public mount(container: HTMLElement): void {
    const root = document.createElement('div');
    root.className = 'profile-contact w-full flex flex-wrap items-center gap-2.5 sm:gap-3 text-xs font-mono';

    root.innerHTML = `
      <!-- Phone Button with Click-to-Copy -->
      <button
        type="button"
        data-contact-phone
        class="inline-flex items-center gap-2 pl-3.5 pr-3 min-h-[44px] sm:min-h-[40px] rounded-[12px] bg-surface-2 hover:bg-surface-3 text-ink-primary shadow-control hover:shadow-control-hover transition-[background-color,color,box-shadow] duration-150 ease-out cursor-pointer select-none group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
        aria-label="Copy phone number ${escapeHtml(this.contact.phoneFormatted)}"
      >
        <svg class="w-3.5 h-3.5 text-ink-muted group-hover:text-ink-primary transition-colors duration-150" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path fill-rule="evenodd" d="M1.5 4.5a3 3 0 013-3h1.372c.86 0 1.61.586 1.819 1.42l1.105 4.423a1.875 1.875 0 01-.694 1.955l-1.293.97c-.135.101-.164.249-.126.352a11.285 11.285 0 006.697 6.697c.103.038.25.009.352-.126l.97-1.293a1.875 1.875 0 011.955-.694l4.423 1.105c.834.209 1.42.959 1.42 1.82V19.5a3 3 0 01-3 3h-2.25C8.552 22.5 1.5 15.448 1.5 6.75V4.5z" clip-rule="evenodd" />
        </svg>
        <span class="tabular-nums text-ink-secondary group-hover:text-ink-primary transition-colors duration-150">${escapeHtml(this.contact.phoneFormatted)}</span>
        <span
          data-copy-indicator
          class="relative w-3.5 h-3.5 flex items-center justify-center shrink-0 ml-0.5 text-ink-muted group-hover:text-accent-text transition-colors duration-150"
        >
          <svg
            data-icon-copy
            class="absolute inset-0 w-full h-full transition-[opacity,transform,filter] duration-700 ease-in-out opacity-100 blur-0 scale-100"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
          <svg
            data-icon-check
            class="absolute inset-0 w-full h-full transition-[opacity,transform,filter] duration-700 ease-in-out opacity-0 blur-[4px] scale-[0.25] pointer-events-none text-accent-text"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </span>
      </button>

      <!-- Email Button with Click-to-Copy -->
      <button
        type="button"
        data-contact-email
        class="inline-flex items-center gap-2 pl-3.5 pr-3 min-h-[44px] sm:min-h-[40px] rounded-[12px] bg-surface-2 hover:bg-surface-3 text-ink-primary shadow-control hover:shadow-control-hover transition-[background-color,color,box-shadow] duration-150 ease-out cursor-pointer select-none group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
        aria-label="Copy email address ${escapeHtml(this.contact.email)}"
      >
        <svg class="w-3.5 h-3.5 text-ink-muted group-hover:text-ink-primary transition-colors duration-150" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M1.5 8.67v8.58a3 3 0 003 3h15a3 3 0 003-3V8.67l-8.928 5.493a3 3 0 01-3.144 0L1.5 8.67z" />
          <path d="M22.5 6.908V6.75a3 3 0 00-3-3h-15a3 3 0 00-3 3v.158l9.714 5.978a1.5 1.5 0 001.572 0L22.5 6.908z" />
        </svg>
        <span class="text-ink-secondary group-hover:text-ink-primary transition-colors duration-150">${escapeHtml(this.contact.email)}</span>
        <span
          data-copy-indicator
          class="relative w-3.5 h-3.5 flex items-center justify-center shrink-0 ml-0.5 text-ink-muted group-hover:text-accent-text transition-colors duration-150"
        >
          <svg
            data-icon-copy
            class="absolute inset-0 w-full h-full transition-[opacity,transform,filter] duration-700 ease-in-out opacity-100 blur-0 scale-100"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
          <svg
            data-icon-check
            class="absolute inset-0 w-full h-full transition-[opacity,transform,filter] duration-700 ease-in-out opacity-0 blur-[4px] scale-[0.25] pointer-events-none text-accent-text"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </span>
      </button>

      <!-- Expanding Flex Spacer -->
      <div data-contact-spacer class="flex-1"></div>

      <!-- Primary Signal Cobalt Resume CTA -->
      <a
        href="${escapeHtml(this.resumeUrl)}"
        target="_blank"
        rel="noopener noreferrer"
        data-contact-resume
        class="inline-flex items-center gap-1.5 pl-4 pr-3.5 min-h-[44px] sm:min-h-[40px] rounded-[12px] bg-accent-solid hover:bg-accent-hover text-white font-sans font-medium text-xs transition-[background-color,transform] duration-150 ease-out cursor-pointer select-none group active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
        aria-label="View Resume"
      >
        <span>View Resume</span>
        <svg
          class="w-3.5 h-3.5 text-white transition-transform duration-150 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
          />
        </svg>
      </a>
    `;

    container.appendChild(root);
    this.rootEl = root;

    this.phoneBtn = root.querySelector<HTMLButtonElement>('[data-contact-phone]');
    this.emailBtn = root.querySelector<HTMLButtonElement>('[data-contact-email]');

    if (this.phoneBtn) {
      this.phoneCopyIcon = this.phoneBtn.querySelector<SVGElement>('[data-icon-copy]');
      this.phoneCheckIcon = this.phoneBtn.querySelector<SVGElement>('[data-icon-check]');
      this.phoneClickHandler = () => {
        void this.handleCopy('phone');
      };
      this.phoneBtn.addEventListener('click', this.phoneClickHandler);
    }

    if (this.emailBtn) {
      this.emailCopyIcon = this.emailBtn.querySelector<SVGElement>('[data-icon-copy]');
      this.emailCheckIcon = this.emailBtn.querySelector<SVGElement>('[data-icon-check]');
      this.emailClickHandler = () => {
        void this.handleCopy('email');
      };
      this.emailBtn.addEventListener('click', this.emailClickHandler);
    }
  }

  private setCopiedState(
    copyIcon: SVGElement | null,
    checkIcon: SVGElement | null,
    copied: boolean
  ): void {
    if (!copyIcon || !checkIcon) return;
    if (copied) {
      copyIcon.classList.remove(...SLOW_OUT_CLASSES, ...COPY_REST_CLASSES);
      copyIcon.classList.add(...FAST_IN_CLASSES, ...COPY_HIDDEN_CLASSES);
      checkIcon.classList.remove(...SLOW_OUT_CLASSES, ...COPY_HIDDEN_CLASSES);
      checkIcon.classList.add(...FAST_IN_CLASSES, ...COPY_REST_CLASSES);
    } else {
      copyIcon.classList.remove(...FAST_IN_CLASSES, ...COPY_HIDDEN_CLASSES);
      copyIcon.classList.add(...SLOW_OUT_CLASSES, ...COPY_REST_CLASSES);
      checkIcon.classList.remove(...FAST_IN_CLASSES, ...COPY_REST_CLASSES);
      checkIcon.classList.add(...SLOW_OUT_CLASSES, ...COPY_HIDDEN_CLASSES);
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

  private async handleCopy(kind: 'phone' | 'email'): Promise<void> {
    const value = kind === 'phone' ? this.contact.phone : this.contact.email;
    const copied = await this.writeClipboard(value);
    if (!copied || !this.rootEl) {
      return;
    }

    if (kind === 'phone') {
      this.setCopiedState(this.phoneCopyIcon, this.phoneCheckIcon, true);
      if (this.phoneTimeout) {
        clearTimeout(this.phoneTimeout);
      }
      this.phoneTimeout = setTimeout(() => {
        this.setCopiedState(this.phoneCopyIcon, this.phoneCheckIcon, false);
        this.phoneTimeout = null;
      }, 1500);
    } else {
      this.setCopiedState(this.emailCopyIcon, this.emailCheckIcon, true);
      if (this.emailTimeout) {
        clearTimeout(this.emailTimeout);
      }
      this.emailTimeout = setTimeout(() => {
        this.setCopiedState(this.emailCopyIcon, this.emailCheckIcon, false);
        this.emailTimeout = null;
      }, 1500);
    }
  }

  public destroy(): void {
    if (this.phoneTimeout) {
      clearTimeout(this.phoneTimeout);
      this.phoneTimeout = null;
    }
    if (this.emailTimeout) {
      clearTimeout(this.emailTimeout);
      this.emailTimeout = null;
    }
    if (this.phoneBtn && this.phoneClickHandler) {
      this.phoneBtn.removeEventListener('click', this.phoneClickHandler);
      this.phoneClickHandler = null;
    }
    if (this.emailBtn && this.emailClickHandler) {
      this.emailBtn.removeEventListener('click', this.emailClickHandler);
      this.emailClickHandler = null;
    }
    if (this.rootEl && this.rootEl.parentElement) {
      this.rootEl.parentElement.removeChild(this.rootEl);
    }
    this.rootEl = null;
    this.phoneBtn = null;
    this.emailBtn = null;
    this.phoneCopyIcon = null;
    this.phoneCheckIcon = null;
    this.emailCopyIcon = null;
    this.emailCheckIcon = null;
  }
}
