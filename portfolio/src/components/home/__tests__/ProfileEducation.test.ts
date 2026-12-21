import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ProfileEducationComponent } from '../ProfileEducation';
import type { ProfileEducationEntry } from '@/domain/types';

describe('ProfileEducationComponent', () => {
  let container: HTMLElement;

  const mockEducation: ProfileEducationEntry = {
    institution: 'Helwan University',
    degree: "Bachelor's in Computer Science",
    period: '2022 – Present',
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
  });

  describe('Rendering with provided education data', () => {
    it('renders root container with data-bento-education attribute and bento styling', () => {
      const comp = new ProfileEducationComponent(mockEducation);
      comp.mount(container);

      const root = container.querySelector('[data-bento-education="true"]');
      expect(root).toBeTruthy();
      expect(root?.className).toContain('p-4');
      expect(root?.className).toContain('rounded-[24px]');
      expect(root?.className).toContain('bg-surface-1');
      expect(root?.className).toContain('shadow-card');
      expect(root?.className).not.toContain('border-white/10');
      expect(root?.className).not.toContain('#ff4421');
      expect(root?.className).toContain('flex');
      expect(root?.className).toContain('flex-col');
      expect(root?.className).toContain('justify-between');
      expect(root?.className).toContain('h-full');
      expect(root?.className).toContain('select-text');
    });

    it('renders graduation cap icon badge and quiet EDUCATION label', () => {
      const comp = new ProfileEducationComponent(mockEducation);
      comp.mount(container);

      const badge = container.querySelector('.bg-surface-2');
      expect(badge).toBeTruthy();
      expect(badge?.querySelector('svg')).toBeTruthy();

      const label = container.querySelector('.uppercase');
      expect(label).toBeTruthy();
      expect(label?.textContent?.trim()).toBe('EDUCATION');
      expect(label?.className).toContain('text-ink-muted');
      expect(container.innerHTML).not.toContain('#ff4421');
    });

    it('renders concentric 8px education items inside 16px-padded 24px card', () => {
      const comp = new ProfileEducationComponent(mockEducation);
      comp.mount(container);

      const innerCard = container.querySelector('[data-education-item]');
      expect(innerCard).toBeTruthy();
      expect(innerCard?.className).toContain('bg-surface-2');
      expect(innerCard?.className).toContain('rounded-[8px]');
      expect(innerCard?.className).not.toContain('border-white/10');

      // Check degree
      const degreeEl = container.querySelector('[data-education-degree]');
      expect(degreeEl).toBeTruthy();
      expect(degreeEl?.textContent?.trim()).toBe("Bachelor's in Computer Science");

      // Check period placed in flex row on the right
      const periodEl = container.querySelector('[data-education-period]');
      expect(periodEl).toBeTruthy();
      expect(periodEl?.textContent?.trim()).toBe('2022 – Present');
      expect(periodEl?.className).toContain('text-right');
      expect(periodEl?.parentElement?.className).toContain('justify-between');

      // Check institution
      const instEl = container.querySelector('[data-education-institution]');
      expect(instEl).toBeTruthy();
      expect(instEl?.textContent?.trim()).toBe('Helwan University');
    });

    it('renders multiple education entries with field and details when array is passed', () => {
      const multiEducation: ProfileEducationEntry[] = [
        {
          degree: '9-Month Professional Diploma',
          period: 'Oct 2025 – Sep 2026',
          field: 'Mobile Application Development (Native)',
          institution: 'Information Technology Institute (ITI), Smart Village Branch',
        },
        {
          degree: 'B.Sc. in Computer Science',
          period: 'Oct 2021 – Jun 2025',
          institution: 'Faculty of Computers and Artificial Intelligence, Benha University',
          details: [
            'Graduation Project: ElevatED',
            'Technologies & Architecture: Dart, Flutter, Python',
            'Grade: Excellent',
          ],
        },
      ];

      const comp = new ProfileEducationComponent(multiEducation);
      comp.mount(container);

      const items = container.querySelectorAll('[data-education-item]');
      expect(items.length).toBe(2);

      expect(items[0].querySelector('[data-education-degree]')?.textContent?.trim()).toBe(
        '9-Month Professional Diploma'
      );
      expect(items[0].querySelector('[data-education-field]')?.textContent?.trim()).toBe(
        'Mobile Application Development (Native)'
      );
      expect(items[0].querySelector('[data-education-period]')?.textContent?.trim()).toBe(
        'Oct 2025 – Sep 2026'
      );

      expect(items[1].querySelector('[data-education-institution]')?.textContent?.trim()).toBe(
        'Faculty of Computers and Artificial Intelligence, Benha University'
      );
      const details = items[1].querySelector('[data-education-details]');
      expect(details).toBeTruthy();
      expect(details?.textContent).toContain('Graduation Project: ElevatED');
      expect(details?.textContent).toContain('Grade: Excellent');
    });

    it('renders left-aligned institution logo inside a white rounded squircle container when entry.logo is provided and omits it when absent', () => {
      const withLogo: ProfileEducationEntry[] = [
        { ...mockEducation, logo: '/logos/iti.jpg' },
        { ...mockEducation },
      ];
      const comp = new ProfileEducationComponent(withLogo);
      comp.mount(container);

      const items = container.querySelectorAll('[data-education-item]');
      const frame = items[0].querySelector<HTMLElement>('[data-education-logo-container]');
      expect(frame).toBeTruthy();
      expect(frame?.className).toContain('bg-white');
      expect(frame?.className).toContain('rounded-[10px]');
      expect(frame?.getAttribute('style')).toContain('corner-shape: squircle');

      const img = frame?.querySelector<HTMLImageElement>('img[data-education-logo]');
      expect(img).toBeTruthy();
      expect(img?.getAttribute('src')).toBe('/logos/iti.jpg');
      expect(img?.className).toContain('object-contain');

      expect(items[1].querySelector('[data-education-logo-container]')).toBeNull();
      expect(items[1].querySelector('img[data-education-logo]')).toBeNull();
    });

    it('renders education item correctly using title, track, and location friendly aliases', () => {
      const aliasEducation: ProfileEducationEntry = {
        title: 'Faculty of Computers and Artificial Intelligence',
        track: 'B.Sc. in Scientific Computing',
        location: 'Benha University',
        period: 'Oct 2021 – Jun 2025',
      } as any;

      const comp = new ProfileEducationComponent(aliasEducation);
      comp.mount(container);

      const degreeEl = container.querySelector('[data-education-degree]');
      const fieldEl = container.querySelector('[data-education-field]');
      const instEl = container.querySelector('[data-education-institution]');
      const periodEl = container.querySelector('[data-education-period]');

      expect(degreeEl?.textContent?.trim()).toBe('Faculty of Computers and Artificial Intelligence');
      expect(fieldEl?.textContent?.trim()).toBe('B.Sc. in Scientific Computing');
      expect(instEl?.textContent?.trim()).toBe('Benha University');
      expect(periodEl?.textContent?.trim()).toBe('Oct 2021 – Jun 2025');
    });

    it('does not have scrollable classes on education list and organizes items compactly', () => {
      const comp = new ProfileEducationComponent(mockEducation);
      comp.mount(container);

      const list = container.querySelector('[data-education-list]');
      expect(list).toBeTruthy();
      expect(list?.className).not.toContain('overflow-y-auto');
      expect(list?.className).not.toContain('max-h-');
      expect(list?.className).not.toContain('justify-between');
    });
  });

  describe('Fallback behavior for undefined or incomplete data', () => {
    it('uses fallback values when education prop is undefined', () => {
      const comp = new ProfileEducationComponent(undefined);
      comp.mount(container);

      const instEl = container.querySelector('[data-education-institution]');
      const degreeEl = container.querySelector('[data-education-degree]');
      const periodEl = container.querySelector('[data-education-period]');

      expect(instEl?.textContent?.trim()).toBe('University');
      expect(degreeEl?.textContent?.trim()).toBe('Computer Science');
      expect(periodEl?.textContent?.trim()).toBe('Present');
    });

    it('uses fallback values when education prop is empty or has blank strings', () => {
      const comp = new ProfileEducationComponent({
        institution: '   ',
        degree: '',
        period: '  ',
      });
      comp.mount(container);

      const instEl = container.querySelector('[data-education-institution]');
      const degreeEl = container.querySelector('[data-education-degree]');
      const periodEl = container.querySelector('[data-education-period]');

      expect(instEl?.textContent?.trim()).toBe('University');
      expect(degreeEl?.textContent?.trim()).toBe('Computer Science');
      expect(periodEl?.textContent?.trim()).toBe('Present');
    });

    it('uses fallback values individually for partially provided education prop', () => {
      const partialComp = new ProfileEducationComponent({
        institution: 'Oxford University',
      } as any);
      partialComp.mount(container);

      const instEl = container.querySelector('[data-education-institution]');
      const degreeEl = container.querySelector('[data-education-degree]');
      const periodEl = container.querySelector('[data-education-period]');

      expect(instEl?.textContent?.trim()).toBe('Oxford University');
      expect(degreeEl?.textContent?.trim()).toBe('Computer Science');
      expect(periodEl?.textContent?.trim()).toBe('Present');
    });

    it('escapes special characters safely against XSS', () => {
      const comp = new ProfileEducationComponent({
        institution: '<script>alert(1)</script>MIT',
        degree: '<img src=x onerror=alert(1)>BSc',
        period: '<b>2024</b>',
      });
      comp.mount(container);

      const instEl = container.querySelector('[data-education-institution]');
      expect(instEl?.innerHTML).not.toContain('<script>');
      expect(instEl?.textContent).toBe('<script>alert(1)</script>MIT');

      const degreeEl = container.querySelector('[data-education-degree]');
      expect(degreeEl?.innerHTML).not.toContain('<img');
      expect(degreeEl?.textContent).toBe('<img src=x onerror=alert(1)>BSc');

      const periodEl = container.querySelector('[data-education-period]');
      expect(periodEl?.innerHTML).not.toContain('<b>');
      expect(periodEl?.textContent).toBe('<b>2024</b>');
    });
  });

  describe('Lifecycle and cleanup', () => {
    it('cleanly removes the root element from parent on destroy', () => {
      const comp = new ProfileEducationComponent(mockEducation);
      comp.mount(container);

      expect(container.children.length).toBe(1);
      expect(container.querySelector('[data-bento-education="true"]')).toBeTruthy();

      comp.destroy();

      expect(container.children.length).toBe(0);
      expect(container.querySelector('[data-bento-education="true"]')).toBeNull();
    });

    it('does not throw when destroy is called without mounting', () => {
      const comp = new ProfileEducationComponent(mockEducation);
      expect(() => comp.destroy()).not.toThrow();
    });

    it('does not throw when destroy is called multiple times', () => {
      const comp = new ProfileEducationComponent(mockEducation);
      comp.mount(container);
      expect(() => {
        comp.destroy();
        comp.destroy();
      }).not.toThrow();
      expect(container.children.length).toBe(0);
    });

    it('supports remounting cleanly after destroy', () => {
      const comp = new ProfileEducationComponent(mockEducation);
      comp.mount(container);
      expect(container.children.length).toBe(1);

      comp.destroy();
      expect(container.children.length).toBe(0);

      comp.mount(container);
      expect(container.children.length).toBe(1);
      expect(container.querySelector('[data-bento-education="true"]')).toBeTruthy();
      expect(container.querySelector('[data-education-institution]')?.textContent?.trim()).toBe('Helwan University');

      comp.destroy();
      expect(container.children.length).toBe(0);
    });
  });
});
