# 014 - Contact Channel Copy Icon Morph & Micro-Animation

- **Status**: Completed
- **Created**: 2026-10-29
- **Last Updated**: 2026-10-29
- **Tech Stack**: Vanilla TypeScript, Tailwind CSS v4, Vitest

---

## 1. Goal Description
Replaced the emoji clipboard icon (`📋`) and floating `"Copied!"` tooltips across both contact buttons (Phone and Email) in `portfolio/src/components/home/ProfileContact.ts` with an inline micro-interaction featuring asymmetric transition physics:
- Dimmed primary copy icon (`text-[#ff4421]/70 group-hover:text-[#ff4421]`).
- **Forward Transition (Copy ➔ Check)**: Snappy and tactile response (200ms `ease-out`) morphing into the confirmation check icon (`opacity-100 blur-0 scale-100`).
- **Reverse Transition (Check ➔ Copy)**: Slower and calmer dissolve (500ms `ease-in-out`) returning gently to the default copy icon after a 1.5s delay.
- Maintained strict component isolation, zero memory leaks, and 100% test coverage.

---

## 2. Implemented Changes

### `portfolio/src/components/home/ProfileContact.ts`
- Removed `📋` emoji spans and floating tooltips.
- Embedded `data-copy-indicator` container inside each button containing:
  - `svg[data-icon-copy]`
  - `svg[data-icon-check]`
- Configured asymmetric transition kinetics:
  - Base/return: `transition-all duration-500 ease-in-out`
  - Active forward click: `duration-200 ease-out`
- Cleanly unbinds listeners and clears timers in `destroy()`.

### `portfolio/src/components/home/__tests__/ProfileContact.test.ts`
- Tested:
  - Removal of emoji `📋` and tooltips.
  - Presence of copy and check icon SVGs.
  - Snappy forward transition classes (`duration-200 ease-out`).
  - Slower, calmer return transition classes (`duration-500 ease-in-out`).
  - Reversion after 1500ms using Vitest fake timers.
  - Full teardown in `destroy()`.

---

## 3. Strict TDD Verification Evidence
1. **Vitest Unit Tests**:
   - Red Phase: Validated failing assertions on `duration-500` return transition.
   - Green Phase: 117/117 passing tests across 19 test files.
2. **Production Build**:
   - `npm --prefix portfolio run build` completed successfully with zero TypeScript or bundling errors.

---

## Atelier Mineral v2 Migration Update (2026-12-20)
- Replaced `transition-all` / `active:scale-95` / `#ff4421` with property-specific transitions, `active:scale-[0.96]`, and contextual copy→check cross-fade (`scale-[0.25] opacity-0 blur-[4px]` ↔ `scale-100 opacity-100 blur-0`, `text-accent-text`).
- Phone/Email keycaps use `bg-surface-2 hover:bg-surface-3 text-ink-primary shadow-control rounded-[12px] min-h-[44px] sm:min-h-[40px]`.

## Manual Test Polish Update (2026-12-21)
- Restored asymmetric copy→check fast-in (`duration-200 ease-out`) and check→copy slow-out (`duration-700 ease-in-out`) transitions on phone and email keycaps.
- Removed `active:scale-[0.96]` press scaling from phone and email buttons so only the icon animates on click.
