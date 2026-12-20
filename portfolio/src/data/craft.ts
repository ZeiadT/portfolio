import type { CraftDomain, EngineeringPrinciple } from '@/domain/types';

export const CRAFT_DOMAINS: ReadonlyArray<CraftDomain> = [
  {
    id: 'native-android',
    index: '01',
    title: 'Native Android Systems',
    thesis:
      'Production-grade Android engineering centered on reactive UI rendering, strict unidirectional state flow, and predictable local persistence.',
    capabilities: [
      'Kotlin',
      'Jetpack Compose',
      'MVI / MVVM',
      'Coroutines & Flow',
      'Room SQLite',
      'Macrobenchmark',
    ],
    verifiedProjectIds: ['dusk', 'gusto'],
    colSpanDesktop: 7,
  },
  {
    id: 'cross-platform-kmp',
    index: '02',
    title: 'Cross-Platform & KMP',
    thesis:
      'Sharing domain rules, state pipelines, and reactive UI across Android and iOS without forfeiting native ergonomics or platform hooks.',
    capabilities: [
      'Kotlin Multiplatform',
      'Compose Multiplatform',
      'Flutter & Dart',
      'Swift / UIKit',
      'BLoC',
    ],
    verifiedProjectIds: ['cargo', 'sportx', 'elevated'],
    colSpanDesktop: 5,
  },
  {
    id: 'distributed-dotnet-realtime',
    index: '03',
    title: 'Distributed .NET & Realtime Transport',
    thesis:
      'Low-latency bidirectional telemetry pipelines pairing resilient mobile clients with ASP.NET Core gateways and native Windows daemons.',
    capabilities: [
      'C# / .NET',
      'SignalR Hubs',
      'WebSockets',
      'gRPC',
      'Azure & Redis',
      'Win32 P/Invoke',
    ],
    verifiedProjectIds: ['cargo', 'wireless-mouse'],
    colSpanDesktop: 5,
  },
  {
    id: 'architecture-persistence-tdd',
    index: '04',
    title: 'Clean Architecture, Persistence & TDD',
    thesis:
      'Domain-first boundaries that isolate UI frameworks, shaders, and transport clients behind testable contracts and zero-leak lifecycle disposal.',
    capabilities: [
      'Clean Architecture',
      'Offline-First Sync',
      'SQLDelight & Core Data',
      'Strict TDD',
      'Contract Isolation',
    ],
    verifiedProjectIds: ['dusk', 'sportx', 'elevated'],
    colSpanDesktop: 7,
  },
];

export const ENGINEERING_PRINCIPLES: ReadonlyArray<EngineeringPrinciple> = [
  {
    index: '01',
    title: 'Offline-First',
    description:
      'Deterministic local persistence (Room, Core Data, SQLDelight) ahead of network reconciliation.',
  },
  {
    index: '02',
    title: 'Clean Boundaries',
    description:
      'Pure domain contracts isolated from UI frameworks, shaders, and transport protocols.',
  },
  {
    index: '03',
    title: 'Kinetic Precision',
    description:
      'GPU-composited motion budgets at 60fps with full prefers-reduced-motion parity.',
  },
  {
    index: '04',
    title: 'Verified by TDD',
    description:
      'Edge-case unit suites, lifecycle disposal proofs, and cold-start benchmarks.',
  },
];
