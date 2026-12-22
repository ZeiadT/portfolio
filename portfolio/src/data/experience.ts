import type { ExperienceEntry } from '@/domain/types';

/**
 * Chronological work experience records (earliest -> most recent).
 */
export const EXPERIENCE_ENTRIES: readonly ExperienceEntry[] = [
  {
    id: 'arkedia-flutter-intern',
    role: 'Flutter Intern',
    company: 'Arkedia',
    location: 'Remote',
    period: 'Jul 2025 – Sep 2025',
    summary:
      'Built real-time delivery tracking and persistent mobile security workflows in Flutter.',
    highlights: [
      'Implemented real-time geolocation tracking using GPS and SignalR for live delivery monitoring.',
      'Developed a device fingerprinting solution to enforce persistent user blocking across app reinstalls.',
    ],
    techTags: ['Flutter', 'Dart', 'GPS', 'SignalR', 'Device Fingerprinting'],
  },
  {
    id: 'military-service-it-developer',
    role: 'IT & Software Developer',
    company: 'Military Service – IT Department',
    location: 'Cairo, Egypt',
    period: 'Sep 2026 – Dec 2026',
    summary:
      'Accelerated legacy C# and SQL systems while delivering internal workflow tools and database administration.',
    highlights: [
      'Optimized existing C# and SQL projects for an 80% startup time boost and added new features.',
      'Built lightweight internal applications to accelerate daily departmental workflows.',
      'Administered and maintained SQL databases as a database administrator.',
      'Provided IT technical support by diagnosing and resolving issues on employees’ devices.',
    ],
    techTags: ['C#', '.NET', 'SQL', 'Database Administration'],
    metric: {
      label: 'Startup Boost',
      value: '80%',
    },
  },
];
