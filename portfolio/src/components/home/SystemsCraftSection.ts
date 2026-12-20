import type {
  CraftDomain,
  Engine,
  EngineeringPrinciple,
  ProjectDetails,
} from '@/domain/types';
import { CRAFT_DOMAINS, ENGINEERING_PRINCIPLES } from '@/data/craft';
import { PROJECTS } from '@/data/projects';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export interface SystemsCraftSectionOptions {
  domains?: ReadonlyArray<CraftDomain>;
  principles?: ReadonlyArray<EngineeringPrinciple>;
  projects?: ReadonlyArray<ProjectDetails>;
  onSelectProject?: (project: ProjectDetails) => void;
}

/**
 * SystemsCraftSection (Zones 3 & 4)
 * Renders the asymmetric 12-column Engineering Architecture matrix (7/5 + 5/7)
 * with live project proof triggers and the 4-column Engineering Standards Ledger.
 */
export class SystemsCraftSection implements Engine {
  public readonly id = 'systems-craft';

  private readonly domains: ReadonlyArray<CraftDomain>;
  private readonly principles: ReadonlyArray<EngineeringPrinciple>;
  private readonly projectMap: Map<string, ProjectDetails>;
  private readonly onSelectProject?: (project: ProjectDetails) => void;

  private rootEl: HTMLElement | null = null;
  private cleanups: Array<() => void> = [];

  constructor(options: SystemsCraftSectionOptions = {}) {
    this.domains = options.domains ?? CRAFT_DOMAINS;
    this.principles = options.principles ?? ENGINEERING_PRINCIPLES;
    const projectList = options.projects ?? (PROJECTS as ReadonlyArray<ProjectDetails>);
    this.projectMap = new Map(projectList.map((project) => [project.id, project]));
    this.onSelectProject = options.onSelectProject;
  }

  public mount(container: HTMLElement): void {
    this.destroy();

    const root = document.createElement('div');
    root.setAttribute('data-systems-craft', 'true');
    root.className =
      'w-full max-w-[85rem] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-22 flex flex-col gap-10 select-text';

    const headerHtml = `
      <header class="flex flex-col gap-2">
        <span class="text-xs font-mono uppercase tracking-[0.16em] text-ink-muted">
          ENGINEERING ARCHITECTURE
        </span>
        <h2 class="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-ink-primary text-balance">
          Systems &amp; Technical Craft
        </h2>
      </header>
    `;

    const domainsHtml = this.domains
      .map((domain) => {
        const spanClass = domain.colSpanDesktop === 7 ? 'lg:col-span-7' : 'lg:col-span-5';
        const chipsHtml = domain.capabilities
          .map(
            (cap) => `
              <span
                data-capability-chip
                class="inline-flex items-center rounded-[8px] bg-surface-2 px-2.5 py-1 text-xs font-mono text-ink-primary border border-border-subtle"
              >${escapeHtml(cap)}</span>
            `
          )
          .join('');

        const validProjects = domain.verifiedProjectIds
          .map((id) => this.projectMap.get(id))
          .filter((p): p is ProjectDetails => Boolean(p));

        const proofRowHtml =
          validProjects.length > 0
            ? `
              <div class="border-t border-border-subtle pt-3 mt-auto flex flex-wrap items-center gap-2">
                <span class="text-[11px] font-mono uppercase tracking-wider text-ink-muted mr-1">
                  Verified in:
                </span>
                ${validProjects
                  .map(
                    (project) => `
                      <button
                        type="button"
                        data-proof-project="${escapeHtml(project.id)}"
                        class="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] rounded-[8px] bg-accent-subtle text-accent-text pl-3 pr-2.5 text-xs font-mono font-medium active:scale-[0.96] transition-[background-color,color,transform] duration-150 ease-out cursor-pointer hover:bg-accent-solid hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                      >
                        <span>${escapeHtml(project.title)}</span>
                        <span aria-hidden="true">↗</span>
                      </button>
                    `
                  )
                  .join('')}
              </div>
            `
            : '';

        return `
          <article
            data-craft-domain="${escapeHtml(domain.id)}"
            class="${spanClass} rounded-[24px] bg-surface-1 p-4 shadow-card flex flex-col gap-5"
          >
            <div class="flex flex-col gap-2.5 p-2">
              <div class="flex items-center gap-2.5">
                <span
                  data-domain-index
                  class="text-xs font-mono font-semibold text-accent-text tabular-nums"
                >${escapeHtml(domain.index)}</span>
                <span class="h-px flex-1 bg-border-subtle" aria-hidden="true"></span>
              </div>
              <h3 class="text-lg sm:text-xl font-semibold tracking-tight text-ink-primary text-balance">
                ${escapeHtml(domain.title)}
              </h3>
              <p class="text-sm text-ink-secondary leading-relaxed text-pretty">
                ${escapeHtml(domain.thesis)}
              </p>
            </div>

            <div class="flex flex-wrap gap-2 px-2">
              ${chipsHtml}
            </div>

            ${proofRowHtml}
          </article>
        `;
      })
      .join('');

    const ledgerHtml = `
      <div
        data-standards-ledger
        class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-border-subtle pt-8 gap-6"
      >
        ${this.principles
          .map(
            (principle) => `
              <div data-standard-item class="flex flex-col gap-2">
                <span class="text-xs font-mono font-semibold text-ink-muted tabular-nums">
                  ${escapeHtml(principle.index)}
                </span>
                <h3 class="text-xs font-mono uppercase tracking-[0.12em] font-semibold text-ink-primary">
                  ${escapeHtml(principle.title)}
                </h3>
                <p class="text-xs sm:text-sm text-ink-secondary leading-relaxed text-pretty">
                  ${escapeHtml(principle.description)}
                </p>
              </div>
            `
          )
          .join('')}
      </div>
    `;

    root.innerHTML = `
      ${headerHtml}
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6">
        ${domainsHtml}
      </div>
      ${ledgerHtml}
    `;

    // Bind verified project proof button handlers
    const proofButtons = root.querySelectorAll<HTMLButtonElement>('button[data-proof-project]');
    proofButtons.forEach((button) => {
      const projectId = button.getAttribute('data-proof-project');
      if (!projectId) return;
      const project = this.projectMap.get(projectId);
      if (!project) return;

      const handler = () => {
        this.onSelectProject?.(project);
      };
      button.addEventListener('click', handler);
      this.cleanups.push(() => {
        button.removeEventListener('click', handler);
      });
    });

    container.appendChild(root);
    this.rootEl = root;
  }

  public destroy(): void {
    this.cleanups.forEach((cleanup) => cleanup());
    this.cleanups = [];

    if (this.rootEl) {
      this.rootEl.remove();
      this.rootEl = null;
    }
  }
}
