import './style.css';
import { PROJECTS } from '@/data/projects';
import { PROFILE_DATA } from '@/data/profile';
import { EXPERIENCE_ENTRIES } from '@/data/experience';
import { SKILL_CATEGORIES } from '@/data/skills';
import { ThemeController } from '@/engines/theme';
import { ElasticBandEngine } from '@/engines/band';
import { BackgroundCanvasEngine } from '@/engines/background';
import { ProfileHeader } from '@/components/home/ProfileHeader';
import { ExperienceSection } from '@/components/experience';
import { ProjectsSection } from '@/components/home/ProjectsSection';
import { SkillsSection } from '@/components/skills';
import { SiteFooterSection } from '@/components/footer';
import { ProjectDetailsPage } from '@/components/projects/ProjectDetailsPage';
import type { MainSectionId, ProjectDetails } from '@/domain/types';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

class App {
  private themeController: ThemeController;
  private unsubscribeTheme: (() => void) | null = null;
  private isBackgroundDestroyed = false;
  private experienceSection: ExperienceSection;
  private projectsSection: ProjectsSection;
  private skillsSection: SkillsSection;
  private footerSection: SiteFooterSection;
  private bandEngine: ElasticBandEngine;
  private backgroundEngine: BackgroundCanvasEngine;
  private profileHeader: ProfileHeader;
  private projectDetailsPage: ProjectDetailsPage;
  private pulseTimeoutId: number | null = null;

  constructor() {
    this.themeController = new ThemeController();
    const initialMode = this.themeController.init();

    this.projectDetailsPage = new ProjectDetailsPage({
      projects: PROJECTS as ProjectDetails[],
      mainStage: document.getElementById('app'),
      initialTheme: initialMode,
    });
    this.experienceSection = new ExperienceSection(EXPERIENCE_ENTRIES, {
      initialTheme: initialMode,
      onReachOut: () => {
        this.scrollToElementId('footer-section');
        if (this.pulseTimeoutId !== null) {
          window.clearTimeout(this.pulseTimeoutId);
        }
        this.pulseTimeoutId = window.setTimeout(() => {
          this.pulseTimeoutId = null;
          this.footerSection.triggerShaderPulse(1.0);
        }, prefersReducedMotion() ? 0 : 320);
      },
    });
    this.projectsSection = new ProjectsSection(PROJECTS, {
      initialTheme: initialMode,
      onProjectSelect: (project) => {
        this.projectDetailsPage.open(project as ProjectDetails);
      },
    });
    this.skillsSection = new SkillsSection(SKILL_CATEGORIES, {
      initialTheme: initialMode,
    });
    this.footerSection = new SiteFooterSection({
      links: PROFILE_DATA.links,
      initialTheme: initialMode,
      onNavigateSection: (id) => this.navigateToSection(id),
      onBackToTop: () => {
        window.scrollTo({
          top: 0,
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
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

        // Hide splash header overlay so its invisible bottom enter-pill wrapper cannot block footer clicks
        const heroHeader = document.getElementById('hero-header');
        if (heroHeader) {
          heroHeader.style.display = 'none';
          heroHeader.style.pointerEvents = 'none';
        }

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

    // 2. Mount Zone 1: Home Profile Header (Bento Grid)
    const profileContainer = document.getElementById('home-profile-section');
    if (profileContainer) {
      this.profileHeader.mount(profileContainer);
    }

    // 3. Mount Zone 2: Work Experience (Surface Drift & Quiet Giant Statement)
    const experienceContainer = document.getElementById('experience-container');
    if (experienceContainer) {
      this.experienceSection.mount(experienceContainer);
    }

    // 4. Mount Elastic Band / Splash Engine
    const bandContainer = document.getElementById('band-container');
    if (bandContainer) {
      this.bandEngine.mount(bandContainer, {
        bentoController: this.profileHeader.getRevealController(),
      });
    }

    // 5. Mount Zone 3: Projects Section & 3D Carousel Engine
    const carouselContainer = document.getElementById('carousel-container');
    if (carouselContainer) {
      this.projectsSection.mount(carouselContainer);
    }

    // 6. Mount Zone 4: Dual-Layout Skills Matrix
    const skillsContainer = document.getElementById('skills-container');
    if (skillsContainer) {
      this.skillsSection.mount(skillsContainer);
    }

    // 7. Mount Zone 6: Site Footer & Docked Horizon Tide Shader
    const footerContainer = document.getElementById('footer-container');
    if (footerContainer) {
      this.footerSection.mount(footerContainer);
    }

    // 8. Mount Slide-In Project Details Page Stage
    const detailStage = document.getElementById('project-detail-stage');
    if (detailStage) {
      this.projectDetailsPage.mount(detailStage);
    }

    // 9. Subscribe all theme-aware engines and sections to ThemeController
    this.unsubscribeTheme = this.themeController.subscribe((mode) => {
      if (!this.isBackgroundDestroyed) {
        this.backgroundEngine.setTheme(mode);
      }
      this.bandEngine.setTheme(mode);
      this.profileHeader.setTheme(mode);
      this.experienceSection.setTheme(mode);
      this.projectsSection.setTheme(mode);
      this.skillsSection.setTheme(mode);
      this.footerSection.setTheme(mode);
      this.projectDetailsPage.setTheme(mode);
    });

    // 10. Global resize dispatch
    window.addEventListener('resize', this.handleResize);

    console.log(`[Portfolio] Bootstrapped with ${PROJECTS.length} domain projects (${initialMode} mode).`);
  }

  private navigateToSection(id: MainSectionId): void {
    if (id === 'home') {
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
      return;
    }
    const map: Record<Exclude<MainSectionId, 'home'>, string> = {
      experience: 'experience-section',
      projects: 'carousel-container',
      skills: 'skills-section',
      footer: 'footer-section',
    };
    this.scrollToElementId(map[id]);
  }

  private scrollToElementId(elementId: string): void {
    const target = document.getElementById(elementId);
    if (!target) return;
    target.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
  }

  private handleResize = (): void => {
    this.experienceSection.resize();
    this.projectsSection.resize();
    this.footerSection.resize();
  };

  public destroy(): void {
    window.removeEventListener('resize', this.handleResize);
    if (this.pulseTimeoutId !== null) {
      window.clearTimeout(this.pulseTimeoutId);
      this.pulseTimeoutId = null;
    }
    if (this.unsubscribeTheme) {
      this.unsubscribeTheme();
      this.unsubscribeTheme = null;
    }
    this.themeController.destroy();
    this.footerSection.destroy();
    this.skillsSection.destroy();
    this.projectsSection.destroy();
    this.experienceSection.destroy();
    this.profileHeader.destroy();
    this.projectDetailsPage.destroy();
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
