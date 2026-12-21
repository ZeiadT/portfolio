/**
 * ProfileQuote Component
 * Renders the personal quote centered horizontally in the space between the image
 * and the left side of the screen, matching the wireframe composition.
 */
export class ProfileQuote {
  private quote: string;
  private rootEl: HTMLElement | null = null;

  constructor(quote: string) {
    this.quote = quote;
  }

  public mount(container: HTMLElement): void {
    const root = document.createElement('div');
    root.className =
      'profile-quote-section w-full flex-1 flex items-center justify-center py-4 sm:py-5 lg:py-2 select-text';

    root.innerHTML = `
      <blockquote
        data-profile-quote
        class="text-center font-sans font-normal italic text-base sm:text-lg md:text-xl lg:text-[1.5rem] text-ink-primary tracking-[-0.015em] leading-snug sm:leading-[1.42] max-w-2xl text-balance"
      >
        ${this.quote}
      </blockquote>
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
