/**
 * Monochrome inline SVG icon registry (currentColor, stroke-width parity).
 * Kept lightweight and self-contained so SkillsSection has zero external asset dependencies.
 */
const ICON_PATHS: Readonly<Record<string, string>> = {
  // Brand / Languages / Tech marks (minimal geometric silhouettes)
  kotlin: '<path d="M4 4h16L12 12l8 8H4V4z" />',
  java: '<path d="M6 17h10a3 3 0 003-3v-1H6v4zm13-4h1a2 2 0 010 4h-1M8 9c0-1.5 1-2 1-3.5M12 9c0-1.5 1-2 1-3.5M6 20h12" />',
  dart: '<path d="M6 15V6l6 2 6 6-3 6H9l-3-5zm0-9l6 14M12 8l6 6" />',
  csharp: '<path d="M9 8a4 4 0 100 8M15 9v6M18 9v6M13.5 11h6M13.5 13h6" />',
  cpp: '<path d="M8 8a4 4 0 100 8M13.5 10v4M11.5 12h4M19 10v4M17 12h4" />',
  python: '<path d="M12 3h2a3 3 0 013 3v3H9a3 3 0 00-3 3v2H4a2 2 0 01-2-2V9a3 3 0 013-3h4M12 21h-2a3 3 0 01-3-3v-3h8a3 3 0 003-3v-2h2a2 2 0 012 2v3a3 3 0 01-3 3h-4" />',
  compose: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zm0 9l8-4.5M12 12v9M12 12L4 7.5" />',
  kmp: '<path d="M4 5h7l-4 7 4 7H4V5zm9 0h7l-4 7 4 7h-7l4-7-4-7z" />',
  cmp: '<path d="M12 3l7 4v10l-7 4-7-4V7l7-4zm0 5l4 2.2v4.6L12 17l-4-2.2v-4.6L12 8z" />',
  flutter: '<path d="M14 3L5 12l3 3 12-12h-6zm0 9l-5 5 5 4h6l-6-6 3-3h-3z" />',
  ktor: '<path d="M7 7l5-4 5 4-5 4-5-4zm0 10l5 4 5-4-5-4-5 4zM4 12l3-3 3 3-3 3-3-3zm10 0l3-3 3 3-3 3-3-3z" />',
  graphql: '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9L12 3zm0 0l7.8 13.5H4.2L12 3z" />',
  hilt: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zm-3 9h6M12 9v6" />',
  koin: '<circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" />',
  dotnet: '<circle cx="6.5" cy="15.5" r="1.2" fill="currentColor" stroke="none" /><path d="M10 17V9l6 8V9" />',
  postgresql: '<path d="M12 4c-4.5 0-7 2.5-7 6.5 0 3.2 2 5.5 4.5 6.5V20h5v-3c2.5-1 4.5-3.3 4.5-6.5C19 6.5 16.5 4 12 4zm-2 6h.01M14 10h.01" />',
  firebase: '<path d="M6 17l2-12 4 6 3-4 3 10-6 4-6-4z" />',
  git: '<circle cx="7" cy="6" r="2" /><circle cx="17" cy="6" r="2" /><circle cx="7" cy="18" r="2" /><path d="M7 8v8M17 8c0 4-3 4-10 4" />',
  workflow: '<rect x="3" y="4" width="6" height="5" rx="1.2" /><rect x="15" y="4" width="6" height="5" rx="1.2" /><rect x="9" y="15" width="6" height="5" rx="1.2" /><path d="M6 9v3a2 2 0 002 2h8a2 2 0 002-2V9M12 14v1" />',
  figma: '<path d="M9 4h3v5H9a2.5 2.5 0 010-5zm3 0h3a2.5 2.5 0 010 5h-3V4zm0 5h3a2.5 2.5 0 010 5h-3V9zm-3 0h3v5H9a2.5 2.5 0 010-5zm0 5h3v2.5A2.5 2.5 0 119 14z" />',

  // General engineering & category icons
  code: '<path d="M8 9l-4 3 4 3M16 9l4 3-4 3M13.5 6l-3 12" />',
  'code-brackets': '<path d="M8 5H6a2 2 0 00-2 2v3a2 2 0 01-1.5 2A2 2 0 014 14v3a2 2 0 002 2h2M16 5h2a2 2 0 012 2v3a2 2 0 001.5 2 2 2 0 00-1.5 2v3a2 2 0 01-2 2h-2" />',
  android: '<path d="M7 11a5 5 0 0110 0v6a2 2 0 01-2 2H9a2 2 0 01-2-2v-6zm0 0h10M9 6L7.5 4M15 6l1.5-2" />',
  layers: '<path d="M12 3l9 4.5-9 4.5-9-4.5L12 3zm-9 9l9 4.5 9-4.5M3 16.5L12 21l9-4.5" />',
  architecture: '<path d="M4 20h16M6 20V8l6-4 6 4v12M10 12h4M10 16h4" />',
  network: '<circle cx="12" cy="5" r="2.2" /><circle cx="5.5" cy="18" r="2.2" /><circle cx="18.5" cy="18" r="2.2" /><path d="M12 7.2V12m0 0l-5.2 4.5M12 12l5.2 4.5" />',
  'shield-check': '<path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3zm-3 9l2 2 4-4" />',
  server: '<rect x="4" y="4" width="16" height="6" rx="1.5" /><rect x="4" y="14" width="16" height="6" rx="1.5" /><path d="M8 7h.01M8 17h.01" />',
  wrench: '<path d="M14.7 6.3a4 4 0 00-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 005.4-5.4l-2.3 2.3-2.4-2.4 1.7-2.9z" />',
  users: '<circle cx="9" cy="8" r="3" /><path d="M3 19a6 6 0 0112 0M16 5.5a3 3 0 010 5.5M18 14a5 5 0 013 5" />',
  database: '<ellipse cx="12" cy="5.5" rx="7" ry="2.5" /><path d="M5 5.5v13c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-13M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5" />',
  palette: '<circle cx="12" cy="12" r="8" /><circle cx="9" cy="10" r="1" fill="currentColor" stroke="none" /><circle cx="12" cy="8" r="1" fill="currentColor" stroke="none" /><circle cx="15" cy="10" r="1" fill="currentColor" stroke="none" />',
  compass: '<circle cx="12" cy="12" r="8.5" /><path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" />',
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2" /><rect x="9.5" y="9.5" width="5" height="5" rx="0.8" /><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" />',
  activity: '<path d="M3 12h4l2.5-7 5 14 2.5-7H21" />',
  layout: '<rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9.5h18M9 9.5V20" />',
  clock: '<circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" />',
  cog: '<circle cx="12" cy="12" r="3.2" /><circle cx="12" cy="12" r="7.5" stroke-dasharray="3 2.5" />',
  bell: '<path d="M6 16v-5a6 6 0 1112 0v5l1.5 2h-15L6 16zm4.5 2a1.5 1.5 0 003 0" />',
  'map-pin': '<path d="M12 21s-6-5.6-6-10.5a6 6 0 1112 0C18 15.4 12 21 12 21z" /><circle cx="12" cy="10.5" r="2" />',
  globe: '<circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.5 2.4 3.8 5.4 3.8 8.5s-1.3 6.1-3.8 8.5c-2.5-2.4-3.8-5.4-3.8-8.5s1.3-6.1 3.8-8.5z" />',
  sparkles: '<path d="M12 3l1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3z" />',
  box: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zm0 9l8-4.5M12 12v9M12 12L4 7.5" />',
  radio: '<circle cx="12" cy="12" r="2" /><path d="M8.5 8.5a5 5 0 000 7M15.5 8.5a5 5 0 010 7M5.5 5.5a9 9 0 000 13M18.5 5.5a9 9 0 010 13" />',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.2" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2" />',
  'git-branch': '<circle cx="6" cy="6" r="2" /><circle cx="6" cy="18" r="2" /><circle cx="18" cy="8" r="2" /><path d="M6 8v8M18 10c0 4-6 2-12 6" />',
  zap: '<path d="M13 2L4.5 13H12l-1 9 8.5-11H12l1-9z" />',
  flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 001.7 3h10.6a2 2 0 001.7-3l-5-9V3" />',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" />',
  cloud: '<path d="M6.5 18h11a4 4 0 00.8-7.9A5.5 5.5 0 007.8 8.7 4 4 0 006.5 18z" />',
  send: '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z" />',
  'credit-card': '<rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h4" />',
  'shopping-bag': '<path d="M6 8h12l1 12H5L6 8zm3 0V6a3 3 0 016 0v2" />',
  message: '<path d="M4 6a2 2 0 012-2h12a2 2 0 012 2v8a2 2 0 01-2 2H9l-5 4V6z" />',
};

const DEFAULT_PATH = '<circle cx="12" cy="12" r="7" /><path d="M12 8.5v7M8.5 12h7" />';

function sanitizeClassName(value: string): string {
  return value.replace(/[^A-Za-z0-9_\-:\/\[\]. ]/g, '').trim();
}

export function getSkillIconSvg(iconKey: string, className = 'w-4 h-4 shrink-0'): string {
  const path = ICON_PATHS[iconKey] ?? DEFAULT_PATH;
  const safeClass = sanitizeClassName(className) || 'w-4 h-4 shrink-0';
  return `<svg class="${safeClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}
