import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { getByRole } from '@testing-library/dom';
import { App } from './app';
import { appConfig } from './app.config';
import { PLANNED_AREAS } from './areas/areas';

// jsdom, which imitates the browser here, has a screen of 1024 pixels: a large
// one, where the navigation is always visible.
describe('App', () => {
  async function open(address: string) {
    TestBed.configureTestingModule({ providers: appConfig.providers });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl(address);
    await fixture.whenStable();

    const page: HTMLElement = fixture.nativeElement;
    const click = async (role: 'link' | 'button', name: string | RegExp) => {
      getByRole(page, role, { name }).click();
      await fixture.whenStable();
    };
    const heading = () => getByRole(page, 'heading', { level: 1 });
    return { fixture, page, click, heading };
  }

  it('says of every planned area that it is not built yet, and when it comes', async () => {
    const { page, click, heading } = await open('/');

    for (const { name, plan } of PLANNED_AREAS) {
      await click('link', new RegExp(`^${name} Phase`));

      expect(heading().textContent).toBe(name);
      const main = getByRole(page, 'main').textContent;
      expect(main).toContain('Not built yet');
      for (const { phase } of plan) expect(main).toContain(`Phase ${phase}`);
    }
  });

  it('marks the link of the page someone is on', async () => {
    const { page } = await open('/markets');

    const current = getByRole(page, 'link', { current: 'page' });
    expect(current.textContent).toContain('Markets');
  });

  it('puts the name of the page in the title', async () => {
    const { click } = await open('/');
    expect(document.title).toBe('Fallibull');

    await click('link', /^Forecasts Phase/);
    expect(document.title).toBe('Forecasts | Fallibull');
  });

  it('shows a way back when the address does not exist', async () => {
    const { page, heading, click } = await open('/no/such/page');

    expect(heading().textContent).toBe('Page not found');
    expect(document.title).toBe('Page not found | Fallibull');

    await click('link', 'Go to the overview');
    expect(getByRole(page, 'main').textContent).not.toContain('Page not found');
  });

  describe('for people who use the keyboard or a screen reader', () => {
    it('moves the focus to the heading of the next page', async () => {
      const { click, heading } = await open('/');
      await click('link', /^Markets Phase/);

      expect(document.activeElement).toBe(heading());
    });

    it('leaves the focus alone on the first page', async () => {
      const { page } = await open('/markets');

      expect(page.contains(document.activeElement)).toBe(false);
    });

    it('offers to skip the navigation', async () => {
      const { page, click } = await open('/');
      await click('link', 'Skip to content');

      expect(document.activeElement).toBe(getByRole(page, 'main'));
    });
  });

  describe('menu on a small screen', () => {
    async function openSmall() {
      const app = await open('/');
      const button = getByRole(app.page, 'button', { hidden: true });
      button.style.display = 'block';
      return { ...app, button };
    }

    it('opens and closes', async () => {
      const { button, click } = await openSmall();
      expect(button.ariaExpanded).toBe('false');

      await click('button', 'Menu');
      expect(button.ariaExpanded).toBe('true');

      await click('button', 'Menu');
      expect(button.ariaExpanded).toBe('false');
    });

    it('closes when someone picks a page', async () => {
      const { button, click } = await openSmall();
      await click('button', 'Menu');
      await click('link', /^Markets Phase/);

      expect(button.ariaExpanded).toBe('false');
    });

    it('closes with Escape and gives the focus back to its button', async () => {
      const { fixture, page, button, click } = await openSmall();
      await click('button', 'Menu');
      const link = getByRole(page, 'link', { name: /^Markets Phase/ });
      link.focus();
      link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await fixture.whenStable();

      expect(button.ariaExpanded).toBe('false');
      expect(document.activeElement).toBe(button);
    });
  });
});
