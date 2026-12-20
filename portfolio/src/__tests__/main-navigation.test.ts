import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PROJECTS } from '@/data/projects';
import { PROFILE_DATA } from '@/data/profile';
import { ProjectsSection } from '@/components/home/ProjectsSection';
import { SystemsCraftSection } from '@/components/home/SystemsCraftSection';
import { EditorialFooterSection } from '@/components/home/EditorialFooterSection';
import { ProjectDetailsModal } from '@/components/projects/ProjectDetailsModal';
import { ThemeController } from '@/engines/theme';
import type { ProjectDetails } from '@/domain/types';

describe('Main Screen Project Navigation Integration', () => {
  let container: HTMLElement;
  let projectsSection: ProjectsSection | null = null;
  let detailsModal: ProjectDetailsModal | null = null;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    container.id = 'carousel-container';
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (projectsSection) {
      projectsSection.destroy();
      projectsSection = null;
    }
    if (detailsModal) {
      detailsModal.destroy();
      detailsModal = null;
    }
    document.body.innerHTML = '';
  });

  it('connects ProjectsSection onProjectSelect callback to open ProjectDetailsModal', () => {
    detailsModal = new ProjectDetailsModal();
    detailsModal.mount(document.body);

    const openSpy = vi.spyOn(detailsModal, 'open');

    projectsSection = new ProjectsSection(PROJECTS, {
      onProjectSelect: (project) => {
        detailsModal?.open(project as ProjectDetails);
      },
    });
    projectsSection.mount(container);

    expect(detailsModal.isOpen()).toBe(false);

    // 1. Trigger selection via active project header trigger
    const trigger = container.querySelector('[data-testid="active-project-trigger"]') as HTMLElement;
    expect(trigger).toBeTruthy();
    trigger.click();

    expect(openSpy).toHaveBeenCalledWith(PROJECTS[0]);
    expect(detailsModal.isOpen()).toBe(true);

    const modalSheet = document.querySelector('[data-project-details-modal]');
    expect(modalSheet).toBeTruthy();
    expect(modalSheet?.textContent).toContain(PROJECTS[0].title);

    // 2. Escape key dismisses modal
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(detailsModal.isOpen()).toBe(false);
  });

  it('opens modal for any selected project from carousel navigation', () => {
    detailsModal = new ProjectDetailsModal();
    detailsModal.mount(document.body);

    projectsSection = new ProjectsSection(PROJECTS, {
      onProjectSelect: (project) => {
        detailsModal?.open(project as ProjectDetails);
      },
    });
    projectsSection.mount(container);

    // Advance to project 2 (Gusto) and select
    projectsSection.selectProject(2);

    expect(detailsModal.isOpen()).toBe(true);
    const modalSheet = document.querySelector('[data-project-details-modal]');
    expect(modalSheet?.textContent).toContain('Gusto');
  });

  it('wires SystemsCraftSection proof triggers, ThemeController live switching, and EditorialFooterSection cleanly', () => {
    const craftContainer = document.createElement('section');
    craftContainer.id = 'systems-craft-container';
    const footerContainer = document.createElement('footer');
    footerContainer.id = 'editorial-footer-container';
    document.body.appendChild(craftContainer);
    document.body.appendChild(footerContainer);

    const themeController = new ThemeController({ defaultMode: 'light' });
    const initialMode = themeController.init();
    expect(initialMode).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    detailsModal = new ProjectDetailsModal({ initialTheme: initialMode });
    detailsModal.mount(document.body);

    projectsSection = new ProjectsSection(PROJECTS, {
      initialTheme: initialMode,
      onProjectSelect: (project) => {
        detailsModal?.open(project as ProjectDetails);
      },
    });
    projectsSection.mount(container);
    const setProjectsThemeSpy = vi.spyOn(projectsSection, 'setTheme');

    const systemsCraft = new SystemsCraftSection({
      onSelectProject: (project) => {
        detailsModal?.open(project);
      },
    });
    systemsCraft.mount(craftContainer);

    const footerSection = new EditorialFooterSection({ profile: PROFILE_DATA });
    footerSection.mount(footerContainer);

    const unsubscribe = themeController.subscribe((mode) => {
      projectsSection?.setTheme(mode);
      detailsModal?.setTheme(mode);
    });

    // 1. Clicking Cargo proof chip in SystemsCraftSection opens ProjectDetailsModal
    const cargoProof = craftContainer.querySelector<HTMLButtonElement>('button[data-proof-project="cargo"]');
    expect(cargoProof).toBeTruthy();
    cargoProof?.click();
    expect(detailsModal.isOpen()).toBe(true);
    expect(document.querySelector('[data-project-title]')?.textContent?.trim()).toBe('Cargo');

    // 2. Switch to Dusk (light #4247C0 -> dark #8B9BFE) and toggle ThemeController
    detailsModal.open(PROJECTS[0]);
    const lightBadge = document.querySelector('[data-category-badge]') as HTMLElement;
    expect(
      (lightBadge.getAttribute('style') || '').includes('#4247C0') ||
      lightBadge.style.color === 'rgb(66, 71, 192)'
    ).toBe(true);

    themeController.toggle();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(setProjectsThemeSpy).toHaveBeenCalledWith('dark');

    const darkBadge = document.querySelector('[data-category-badge]') as HTMLElement;
    expect(
      (darkBadge.getAttribute('style') || '').includes('#8B9BFE') ||
      darkBadge.style.color === 'rgb(139, 155, 254)'
    ).toBe(true);

    // 3. Footer mounted cleanly below carousel
    expect(footerContainer.querySelector('[data-footer-monolith]')).toBeTruthy();

    unsubscribe();
    themeController.destroy();
    systemsCraft.destroy();
    footerSection.destroy();
    expect(craftContainer.children).toHaveLength(0);
    expect(footerContainer.children).toHaveLength(0);
  });
});
