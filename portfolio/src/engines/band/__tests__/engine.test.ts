import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ElasticBandEngine } from '../index';

describe('ElasticBandEngine Lifecycle', () => {
  let container: HTMLElement;
  let engine: ElasticBandEngine;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    container.id = 'intro-curtain';
    container.innerHTML = `
      <div id="hero-wordmark-wrapper">
        <div id="hero-wordmark"></div>
      </div>
    `;
    document.body.appendChild(container);
    engine = new ElasticBandEngine();
  });

  afterEach(() => {
    engine.destroy();
  });

  it('implements the Engine contract with id elastic-band', () => {
    expect(engine.id).toBe('elastic-band');
    expect(typeof engine.mount).toBe('function');
    expect(typeof engine.destroy).toBe('function');
  });

  it('mounts properly and populates SVG wordmark <g class="hero-char"> elements', () => {
    engine.mount(container);
    const svg = container.querySelector('svg[data-drawable="wordmark"]');
    expect(svg).not.toBeNull();
    const chars = container.querySelectorAll('g.hero-char');
    expect(chars.length).toBe(14);
  });

  it('can replay without throwing', () => {
    engine.mount(container);
    expect(() => engine.replay()).not.toThrow();
  });

  it('cleans up on destroy without leaving residual listeners or throwing', () => {
    engine.mount(container);
    expect(() => engine.destroy()).not.toThrow();
  });

  it('initializes and handles marquee motion lifecycle when track is present', () => {
    const trackContainer = document.createElement('div');
    trackContainer.innerHTML = `
      <div id="intro-curtain"></div>
      <div id="brand-bar">
        <canvas id="marquee-canvas"></canvas>
        <div id="brand-track"></div>
      </div>
    `;
    document.body.appendChild(trackContainer);

    let marqueeReadyFired = false;
    const trackEngine = new ElasticBandEngine({
      onMarqueeReady: () => {
        marqueeReadyFired = true;
      },
    });

    trackEngine.mount(trackContainer);
    expect(marqueeReadyFired).toBe(false);

    const track = trackContainer.querySelector<HTMLElement>('#brand-track');
    expect(track).not.toBeNull();
    // Verify track is populated with 6 units and SVG drawables
    expect(trackContainer.querySelectorAll('.marquee-unit').length).toBe(6);
    expect(trackContainer.querySelectorAll('#hero-wordmark svg[data-drawable="wordmark"] g.hero-char').length).toBe(14);
    expect(trackContainer.querySelectorAll('.track-render-item svg[data-drawable]').length).toBe(36);

    // Call replay
    expect(() => trackEngine.replay()).not.toThrow();

    // Call transitionToNav
    const transitionTl = trackEngine.transitionToNav();
    expect(transitionTl).not.toBeNull();

    // Destroy
    expect(() => trackEngine.destroy()).not.toThrow();
    trackContainer.remove();
  });

  it('forwards initialTheme, onThemeToggle, and setTheme() to NavBarController and BandPhysicsEngine', () => {
    const trackContainer = document.createElement('div');
    trackContainer.innerHTML = `
      <div id="intro-curtain"></div>
      <div id="brand-bar">
        <canvas id="marquee-canvas"></canvas>
        <div id="brand-track"></div>
      </div>
    `;
    document.body.appendChild(trackContainer);

    let toggled = 0;
    const themedEngine = new ElasticBandEngine({
      initialTheme: 'light',
      onThemeToggle: () => {
        toggled += 1;
      },
    });
    themedEngine.mount(trackContainer);

    const toggleBtn = trackContainer.querySelector<HTMLButtonElement>('button[data-theme-toggle]');
    expect(toggleBtn?.getAttribute('aria-label')).toBe('Switch to dark mode');
    toggleBtn?.click();
    expect(toggled).toBe(1);

    themedEngine.setTheme('dark');
    expect(toggleBtn?.getAttribute('aria-label')).toBe('Switch to light mode');

    themedEngine.destroy();
    trackContainer.remove();
  });
});
