import './style.css';
import { PROJECTS } from '@/data/projects';
import { PROFILE_DATA } from '@/data/profile';
import { ThemeController } from '@/engines/theme';
import { ElasticBandEngine } from '@/engines/band';
import { BackgroundCanvasEngine } from '@/engines/background';
import { ProfileHeader } from '@/components/home/ProfileHeader';
import { ProjectsSection } from '@/components/home/ProjectsSection';
import { ProjectDetailsModal } from '@/components/projects/ProjectDetailsModal';
import type { ProjectDetails } from '@/domain/types';

class App {
  private themeController: ThemeController;
  private unsubscribeTheme: (() => void) | null = null;
  private isBackgroundDestroyed = false;
  private projectsSection: ProjectsSection;
  private bandEngine: ElasticBandEngine;
  private backgroundEngine: BackgroundCanvasEngine;
  private profileHeader: ProfileHeader;
  private projectDetailsModal: ProjectDetailsModal;

  constructor() {
    this.themeController = new ThemeController({ defaultMode: 'light' });
    const initialMode = this.themeController.init();

    this.projectDetailsModal = new ProjectDetailsModal({ initialTheme: initialMode });
    this.projectsSection = new ProjectsSection(PROJECTS, {
      initialTheme: initialMode,
      onProjectSelect: (project) => {
        this.projectDetailsModal.open(project as ProjectDetails);
      },
    });
    this.backgroundEngine = new BackgroundCanvasEngine();
    this.profileHeader = new ProfileHeader(PROFILE_DATA, initialMode);
    this.bandEngine = new ElasticBandEngine({
      initialTheme: initialMode,
      onThemeToggle: () => {
        this.themeController.toggle();
      },
      bentoController: () => this.profileHeader.getRevealController(),
      onCollapseStart: () => {
        this.backgroundEngine.triggerShockwave();
      },
      onTransitionComplete: () => {
        const appEl = document.getElementById('app');
        if (appEl) {
          appEl.classList.remove('pointer-events-none');
        }
        document.body.classList.remove('overflow-hidden');
        document.body.classList.add('overflow-y-auto');

        // Unmount background canvas engine to conserve GPU memory after transition
        const bgContainer = document.getElementById('shader-background');
        if (bgContainer) {
          bgContainer.style.display = 'none';
        }
        this.isBackgroundDestroyed = true;
        this.backgroundEngine.destroy();
        console.log('[Portfolio] Transitioned to main screen with active Home Profile.');
      },
    });
  }

  public init(): void {
    const initialMode = this.themeController.getMode();

    // 1. Mount Background Canvas Shader/ASCII Engine
    const bgContainer = document.getElementById('shader-background');
    if (bgContainer) {
      this.backgroundEngine.mount(bgContainer);
      this.backgroundEngine.setTheme(initialMode);
    }

    // 2. Mount Home Profile Header
    const profileContainer = document.getElementById('home-profile-section');
    if (profileContainer) {
      this.profileHeader.mount(profileContainer);
    }

    // 3. Mount Elastic Band / Splash Engine
    const bandContainer = document.getElementById('band-container');
    if (bandContainer) {
      this.bandEngine.mount(bandContainer, {
        bentoController: this.profileHeader.getRevealController(),
      });
    }

    // 4. Mount Projects Section & 3D Carousel Engine
    const carouselContainer = document.getElementById('carousel-container');
    if (carouselContainer) {
      this.projectsSection.mount(carouselContainer);
    }

    // 5. Mount Project Details Deep-Dive Modal into body
    this.projectDetailsModal.mount(document.body);

    // 6. Subscribe all theme-aware engines and sections to ThemeController
    this.unsubscribeTheme = this.themeController.subscribe((mode) => {
      if (!this.isBackgroundDestroyed) {
        this.backgroundEngine.setTheme(mode);
      }
      this.bandEngine.setTheme(mode);
      this.profileHeader.setTheme(mode);
      this.projectsSection.setTheme(mode);
      this.projectDetailsModal.setTheme(mode);
    });

    // 7. Global resize dispatch
    window.addEventListener('resize', this.handleResize);

    console.log(`[Portfolio] Bootstrapped with ${PROJECTS.length} domain projects (${initialMode} mode).`);
  }

  private handleResize = (): void => {
    this.projectsSection.resize();
  };

  public destroy(): void {
    window.removeEventListener('resize', this.handleResize);
    if (this.unsubscribeTheme) {
      this.unsubscribeTheme();
      this.unsubscribeTheme = null;
    }
    this.themeController.destroy();
    this.projectsSection.destroy();
    this.profileHeader.destroy();
    this.projectDetailsModal.destroy();
    this.isBackgroundDestroyed = true;
    this.backgroundEngine.destroy();
    this.bandEngine.destroy();
  }
}

// Bootstrap once DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  const app = new App();
  app.init();
});
