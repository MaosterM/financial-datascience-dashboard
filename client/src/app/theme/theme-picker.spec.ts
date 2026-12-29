import { TestBed } from '@angular/core/testing';
import { getByRole } from '@testing-library/dom';
import { ThemePicker } from './theme-picker';

describe('ThemePicker', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset['theme'];
  });

  async function setUp() {
    const fixture = TestBed.createComponent(ThemePicker);
    await fixture.whenStable();
    const group = getByRole(fixture.nativeElement, 'group', { name: 'Theme' });
    const option = (name: string) => getByRole<HTMLInputElement>(group, 'radio', { name });
    return { option };
  }

  it('shows the current choice', async () => {
    localStorage.setItem('theme', 'light');
    const { option } = await setUp();

    expect(option('Auto').checked).toBe(false);
    expect(option('Light').checked).toBe(true);
    expect(option('Dark').checked).toBe(false);
  });

  it('switches the page to the theme someone picks', async () => {
    const { option } = await setUp();
    option('Dark').click();

    expect(document.documentElement.dataset['theme']).toBe('dark');
  });
});
