import type { StudioThemePalette, ThemeMode } from '@/domain/types';
import { getStudioPalette } from '@/data/studioPalettes';

export const THEME_STORAGE_KEY = 'zm-theme';

export type ThemeListener = (mode: ThemeMode, palette: StudioThemePalette) => void;

export interface ThemeControllerOptions {
  root?: HTMLElement;
  storageKey?: string;
  defaultMode?: ThemeMode;
}

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark';
}

export class ThemeController {
  private readonly root: HTMLElement | null;
  private readonly storageKey: string;
  private readonly defaultMode: ThemeMode;
  private mode: ThemeMode;
  private readonly listeners = new Set<ThemeListener>();

  constructor(options: ThemeControllerOptions = {}) {
    this.root =
      options.root ?? (typeof document !== 'undefined' ? document.documentElement : null);
    this.storageKey = options.storageKey ?? THEME_STORAGE_KEY;
    this.defaultMode = options.defaultMode ?? 'light';
    this.mode = this.defaultMode;
  }

  public init(): ThemeMode {
    const stored = this.readStorage();
    this.mode = isThemeMode(stored) ? stored : this.defaultMode;
    this.applyAttribute(this.mode);
    return this.mode;
  }

  public getMode(): ThemeMode {
    return this.mode;
  }

  public getPalette(): StudioThemePalette {
    return getStudioPalette(this.mode);
  }

  public setMode(mode: ThemeMode): void {
    if (this.mode === mode) {
      return;
    }
    this.mode = mode;
    this.applyAttribute(mode);
    this.writeStorage(mode);
    const palette = this.getPalette();
    for (const listener of this.listeners) {
      listener(mode, palette);
    }
  }

  public toggle(): ThemeMode {
    const next: ThemeMode = this.mode === 'light' ? 'dark' : 'light';
    this.setMode(next);
    return this.mode;
  }

  public subscribe(listener: ThemeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public destroy(): void {
    this.listeners.clear();
  }

  private applyAttribute(mode: ThemeMode): void {
    this.root?.setAttribute('data-theme', mode);
  }

  private readStorage(): string | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      return localStorage.getItem(this.storageKey);
    } catch {
      return null;
    }
  }

  private writeStorage(mode: ThemeMode): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(this.storageKey, mode);
    } catch {
      // Ignore storage access errors (private browsing, sandboxed iframes).
    }
  }
}
