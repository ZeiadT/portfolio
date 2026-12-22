/**
 * Domain Entities & Contracts
 * Pure types - zero UI or external framework dependencies.
 */

export interface ProjectMedia {
  thumbnail: string;
  heroVideo?: string;
  images?: string[];
}

export interface ProjectLinks {
  github?: string;
  live?: string;
  doc?: string;
  demo?: string;
  apk?: string;
}

export interface Project {
  id: string;
  title: string;
  subtitle: string;
  category: 'Android' | 'Cross-Platform' | 'iOS' | 'Full-Stack' | 'Other';
  year: string;
  tags: string[];
  description: string;
  links: ProjectLinks;
  media: ProjectMedia;
  accentColor?: string;
  accent?: DualThemeAccent;
}

export type ThemeMode = 'light' | 'dark';

export interface DualThemeAccent {
  readonly light: string;
  readonly dark: string;
}

export interface StudioThemePalette {
  readonly mode: ThemeMode;
  readonly canvasBg: string;
  readonly navBg: string;
  readonly surface1: string;
  readonly surface2: string;
  readonly inkPrimary: string;
  readonly inkSecondary: string;
  readonly inkMuted: string;
  readonly bandSplashBg: string;
  readonly bandSplashInk: string;
  readonly accentSolid: string;
  readonly accentText: string;
  readonly particleHex: number;
  readonly foilBrass: string;
  readonly globe: {
    readonly sphereBase: string;
    readonly rimGlow: string;
    readonly landDot: string;
    readonly egyptDot: string;
    readonly lightModeFactor: 0 | 1;
  };
  readonly cardPlate: {
    readonly gradStart: string;
    readonly gradEnd: string;
    readonly outerBorder: string;
    readonly innerHighlight: string;
    readonly chipFill: string;
    readonly chipBorder: string;
  };
  readonly horizonTide: {
    readonly deep: string;
    readonly mid: string;
    readonly crest: string;
    readonly alphaScale: number;
    readonly floorBaseAlpha: number;
    readonly lightModeFactor: 0 | 1;
  };
}

export type MainSectionId = 'home' | 'experience' | 'projects' | 'skills' | 'footer';

export interface ExperienceMetric {
  readonly label: string;
  readonly value: string;
}

export interface ExperienceEntry {
  readonly id: string;
  readonly role: string;
  readonly company: string;
  readonly location: string;
  readonly period: string;
  readonly summary: string;
  readonly highlights: readonly string[];
  readonly techTags: readonly string[];
  readonly metric?: ExperienceMetric;
}

export interface SkillItem {
  readonly id: string;
  readonly name: string;
  readonly iconKey: string;
  readonly categoryId: string;
  readonly level?: 'Expert' | 'Advanced' | 'Proficient';
  readonly highlight?: boolean;
}

export interface SkillCategory {
  readonly id: string;
  readonly name: string;
  readonly iconKey: string;
  readonly skills: readonly SkillItem[];
}

export interface CraftDomain {
  readonly id: string;
  readonly index: string;
  readonly title: string;
  readonly thesis: string;
  readonly capabilities: ReadonlyArray<string>;
  readonly verifiedProjectIds: ReadonlyArray<string>;
  readonly colSpanDesktop: 5 | 7;
}

export interface EngineeringPrinciple {
  readonly index: string;
  readonly title: string;
  readonly description: string;
}

export interface ProfileLink {
  label: string;
  url: string;
  icon: 'github' | 'codewars' | 'linkedin' | 'external';
  ariaLabel?: string;
}

export interface ProfileContact {
  phone: string;
  phoneFormatted: string;
  email: string;
}

export interface ProfileAvatarConfig {
  src: string;
  alt: string;
  fallbackInitials: string;
}

export interface ProfileEducationEntry {
  institution?: string;
  degree?: string;
  period: string;
  field?: string;
  details?: string[];
  logo?: string;
  // Friendly aliases
  title?: string;
  track?: string;
  location?: string;
}

export interface ProfileData {
  title: string;
  quote: string;
  summary: string;
  location: string;
  contact: ProfileContact;
  links: ProfileLink[];
  avatar: ProfileAvatarConfig;
  pillars?: string[];
  education?: ProfileEducationEntry | ProfileEducationEntry[];
  resumeUrl?: string;
}

/**
 * Standard lifecycle contract for any visual / interactive engine
 * (3D Carousel, Canvas Marquee Band, Theme Controller, etc.)
 */
export interface Engine {
  readonly id: string;
  mount(container: HTMLElement): void;
  destroy(): void;
  resize?(): void;
}

// --- Architecture & Deep-Dive Contracts ---

export interface ArchitectureNode {
  id: string;
  label: string;
  layer?: 'Presentation' | 'Domain' | 'Data' | 'Network' | 'Hardware' | string;
  x: number;
  y: number;
  description?: string;
}

export interface ArchitectureFlow {
  from: string;
  to: string;
  label?: string;
  bidirectional?: boolean;
}

export interface ArchitectureGraph {
  nodes: ArchitectureNode[];
  flows: ArchitectureFlow[];
}

export interface CodeSnippet {
  filename: string;
  language: 'kotlin' | 'swift' | 'dart' | 'csharp';
  code: string;
  description?: string;
}

export interface ProjectMetric {
  label: string;
  value: string;
  detail?: string;
}

export interface ProjectDetails extends Project {
  longDescription?: string;
  liveStatus?: 'Production' | 'Archived' | 'Active Beta' | 'Open Source' | string;
  architectureDiagram?: string;
  architectureGraph?: ArchitectureGraph;
  architectureHighlights?: string[];
  metrics?: ProjectMetric[];
  codeSnippet?: CodeSnippet;
  galleryScreenshots?: string[];
}
