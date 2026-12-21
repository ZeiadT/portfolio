import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ProfileContactComponent } from '../ProfileContact';
import type { ProfileContact } from '@/domain/types';

describe('ProfileContactComponent', () => {
  let container: HTMLElement;
  const mockContact: ProfileContact = {
    phone: '+201000000000',
    phoneFormatted: '+20 100 000 0000',
    email: 'contact@zeiad.dev',
  };
  const flushPromises = async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
    vi.restoreAllMocks();
  });

  it('renders phone button with dimmed copy icon and animates to check icon on click', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
      writable: true,
    });

    const component = new ProfileContactComponent(mockContact);
    component.mount(container);

    // Confirm emoji and floating tooltips are completely gone
    expect(container.textContent).not.toContain('📋');
    expect(container.querySelector('[data-phone-feedback]')).toBeNull();
    expect(container.querySelector('[data-copy-feedback]')).toBeNull();

    const phoneBtn = container.querySelector<HTMLButtonElement>('button[data-contact-phone]');
    expect(phoneBtn).toBeTruthy();
    expect(phoneBtn?.textContent?.trim()).toContain(mockContact.phoneFormatted);

    const copyIcon = phoneBtn?.querySelector<SVGElement>('[data-icon-copy]');
    const checkIcon = phoneBtn?.querySelector<SVGElement>('[data-icon-check]');
    expect(copyIcon).toBeTruthy();
    expect(checkIcon).toBeTruthy();
    expect(copyIcon?.classList.contains('opacity-100')).toBe(true);
    expect(checkIcon?.classList.contains('opacity-0')).toBe(true);
    expect(copyIcon?.classList.contains('duration-700')).toBe(true);
    expect(copyIcon?.classList.contains('ease-in-out')).toBe(true);
    expect(checkIcon?.classList.contains('scale-[0.25]')).toBe(true);
    expect(checkIcon?.classList.contains('blur-[4px]')).toBe(true);

    phoneBtn?.click();
    await flushPromises();
    expect(writeTextMock).toHaveBeenCalledWith(mockContact.phone);

    expect(copyIcon?.classList.contains('duration-200')).toBe(true);
    expect(copyIcon?.classList.contains('ease-out')).toBe(true);
    expect(checkIcon?.classList.contains('duration-200')).toBe(true);
    expect(checkIcon?.classList.contains('ease-out')).toBe(true);
    expect(copyIcon?.classList.contains('opacity-0')).toBe(true);
    expect(copyIcon?.classList.contains('scale-[0.25]')).toBe(true);
    expect(checkIcon?.classList.contains('opacity-100')).toBe(true);
    expect(checkIcon?.classList.contains('scale-100')).toBe(true);
    expect(checkIcon?.classList.contains('blur-0')).toBe(true);
  });

  it('renders email button and animates to check icon on click', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
      writable: true,
    });

    const component = new ProfileContactComponent(mockContact);
    component.mount(container);

    const emailBtn = container.querySelector<HTMLButtonElement>('button[data-contact-email]');
    expect(emailBtn).toBeTruthy();
    expect(emailBtn?.textContent?.trim()).toContain(mockContact.email);

    const copyIcon = emailBtn?.querySelector<SVGElement>('[data-icon-copy]');
    const checkIcon = emailBtn?.querySelector<SVGElement>('[data-icon-check]');
    expect(copyIcon).toBeTruthy();
    expect(checkIcon).toBeTruthy();

    emailBtn?.click();
    await flushPromises();
    expect(writeTextMock).toHaveBeenCalledWith(mockContact.email);

    expect(copyIcon?.classList.contains('opacity-0')).toBe(true);
    expect(checkIcon?.classList.contains('opacity-100')).toBe(true);
    expect(checkIcon?.classList.contains('scale-100')).toBe(true);
  });

  it('reverts copy icon state back after 1500ms timeout', async () => {
    vi.useFakeTimers();
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
      writable: true,
    });

    const component = new ProfileContactComponent(mockContact);
    component.mount(container);

    const phoneBtn = container.querySelector<HTMLButtonElement>('button[data-contact-phone]');
    const copyIcon = phoneBtn?.querySelector<SVGElement>('[data-icon-copy]');
    const checkIcon = phoneBtn?.querySelector<SVGElement>('[data-icon-check]');

    phoneBtn?.click();
    await flushPromises();
    expect(copyIcon?.classList.contains('opacity-0')).toBe(true);

    vi.advanceTimersByTime(1500);

    expect(copyIcon?.classList.contains('duration-700')).toBe(true);
    expect(copyIcon?.classList.contains('ease-in-out')).toBe(true);
    expect(checkIcon?.classList.contains('duration-700')).toBe(true);
    expect(checkIcon?.classList.contains('ease-in-out')).toBe(true);
    expect(copyIcon?.classList.contains('opacity-100')).toBe(true);
    expect(copyIcon?.classList.contains('scale-100')).toBe(true);
    expect(checkIcon?.classList.contains('opacity-0')).toBe(true);
    expect(checkIcon?.classList.contains('scale-[0.25]')).toBe(true);

    component.destroy();
    vi.useRealTimers();
  });

  it('renders resume button with default resumeUrl and required attributes', () => {
    const component = new ProfileContactComponent(mockContact);
    component.mount(container);

    const resumeLink = container.querySelector<HTMLAnchorElement>('a[data-contact-resume]');
    expect(resumeLink).toBeTruthy();
    expect(resumeLink?.getAttribute('href')).toBe('/resume.pdf');
    expect(resumeLink?.getAttribute('target')).toBe('_blank');
    expect(resumeLink?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(resumeLink?.textContent).toContain('Resume');
    expect(resumeLink?.querySelector('svg')).toBeTruthy();
  });

  it('renders resume button with custom resumeUrl if provided', () => {
    const customUrl = 'https://example.com/custom-cv.pdf';
    const component = new ProfileContactComponent(mockContact, customUrl);
    component.mount(container);

    const resumeLink = container.querySelector<HTMLAnchorElement>('a[data-contact-resume]');
    expect(resumeLink).toBeTruthy();
    expect(resumeLink?.getAttribute('href')).toBe(customUrl);
  });

  it('renders flex-1 spacer positioned between email button and resume link', () => {
    const component = new ProfileContactComponent(mockContact);
    component.mount(container);

    const emailBtn = container.querySelector('[data-contact-email]');
    const spacer = container.querySelector('[data-contact-spacer]');
    const resumeLink = container.querySelector('[data-contact-resume]');

    expect(spacer).toBeTruthy();
    expect(spacer?.classList.contains('flex-1')).toBe(true);

    expect(emailBtn).toBeTruthy();
    expect(resumeLink).toBeTruthy();

    // Verify ordering: emailBtn comes before spacer, spacer comes before resumeLink
    const isEmailBeforeSpacer = !!(emailBtn && spacer && (emailBtn.compareDocumentPosition(spacer) & Node.DOCUMENT_POSITION_FOLLOWING));
    const isSpacerBeforeResume = !!(spacer && resumeLink && (spacer.compareDocumentPosition(resumeLink) & Node.DOCUMENT_POSITION_FOLLOWING));

    expect(isEmailBeforeSpacer).toBe(true);
    expect(isSpacerBeforeResume).toBe(true);
  });

  it('renders phone/email keycaps in surface-2 and Resume as primary Cobalt CTA with zero legacy tokens', () => {
    const component = new ProfileContactComponent(mockContact);
    component.mount(container);

    const phoneBtn = container.querySelector<HTMLButtonElement>('button[data-contact-phone]');
    const emailBtn = container.querySelector<HTMLButtonElement>('button[data-contact-email]');
    const resumeLink = container.querySelector<HTMLAnchorElement>('a[data-contact-resume]');

    expect(phoneBtn?.className).toContain('bg-surface-2');
    expect(phoneBtn?.className).toContain('rounded-[12px]');
    expect(phoneBtn?.className).not.toContain('active:scale-');
    expect(emailBtn?.className).toContain('bg-surface-2');
    expect(emailBtn?.className).not.toContain('active:scale-');
    expect(resumeLink?.className).toContain('bg-accent-solid');
    expect(resumeLink?.className).toContain('text-white');
    expect(resumeLink?.className).toContain('active:scale-[0.96]');
    expect(resumeLink?.className).toContain('pl-4');
    expect(resumeLink?.className).toContain('pr-3.5');

    expect(container.innerHTML).not.toContain('#ff4421');
    expect(container.innerHTML).not.toContain('transition-all');
    expect(container.innerHTML).not.toContain('active:scale-95');

    component.destroy();
  });

  it('handles missing or rejecting clipboard gracefully and clears pending timers on destroy', async () => {
    vi.useFakeTimers();
    const clearSpy = vi.spyOn(globalThis, 'clearTimeout');
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) },
      configurable: true,
      writable: true,
    });

    const component = new ProfileContactComponent(mockContact);
    component.mount(container);
    const phoneBtn = container.querySelector<HTMLButtonElement>('button[data-contact-phone]');
    const phoneCopyIcon = phoneBtn?.querySelector<SVGElement>('[data-icon-copy]');
    const phoneCheckIcon = phoneBtn?.querySelector<SVGElement>('[data-icon-check]');
    expect(() => phoneBtn?.click()).not.toThrow();
    await flushPromises();
    expect(phoneCopyIcon?.classList.contains('opacity-100')).toBe(true);
    expect(phoneCheckIcon?.classList.contains('opacity-0')).toBe(true);
    component.destroy();

    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    const component2 = new ProfileContactComponent(mockContact);
    component2.mount(container);
    const emailBtn = container.querySelector<HTMLButtonElement>('button[data-contact-email]');
    const emailCopyIcon = emailBtn?.querySelector<SVGElement>('[data-icon-copy]');
    const emailCheckIcon = emailBtn?.querySelector<SVGElement>('[data-icon-check]');
    expect(() => emailBtn?.click()).not.toThrow();
    await flushPromises();
    expect(emailCopyIcon?.classList.contains('opacity-100')).toBe(true);
    expect(emailCheckIcon?.classList.contains('opacity-0')).toBe(true);
    component2.destroy();

    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
      writable: true,
    });
    const component3 = new ProfileContactComponent(mockContact);
    component3.mount(container);
    container.querySelector<HTMLButtonElement>('button[data-contact-phone]')?.click();
    await flushPromises();
    component3.destroy();
    expect(clearSpy).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('cleans up elements and timeout listeners on destroy', () => {
    const component = new ProfileContactComponent(mockContact);
    component.mount(container);
    expect(container.children.length).toBeGreaterThan(0);
    expect(container.querySelector('[data-contact-resume]')).toBeTruthy();
    expect(container.querySelector('[data-contact-spacer]')).toBeTruthy();

    component.destroy();
    expect(container.children.length).toBe(0);
    expect(container.querySelector('[data-contact-resume]')).toBeNull();
    expect(container.querySelector('[data-contact-spacer]')).toBeNull();
  });
});
