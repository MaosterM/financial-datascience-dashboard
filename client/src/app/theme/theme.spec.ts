import { TestBed } from '@angular/core/testing';
import { Theme } from './theme';

describe('Theme', () => {
  const page = document.documentElement;

  beforeEach(() => {
    localStorage.clear();
    delete page.dataset['theme'];
  });

  it('follows the device until someone chooses', () => {
    expect(TestBed.inject(Theme).choice()).toBe('auto');
    expect(page.dataset['theme']).toBeUndefined();
  });

  it('puts a choice on the page and remembers it', () => {
    TestBed.inject(Theme).choose('dark');

    expect(page.dataset['theme']).toBe('dark');
    expect(localStorage.getItem('theme')).toBe('dark');
  });

  it('starts with the remembered choice', () => {
    localStorage.setItem('theme', 'light');

    expect(TestBed.inject(Theme).choice()).toBe('light');
    expect(page.dataset['theme']).toBe('light');
  });

  it('forgets the choice when it goes back to the device setting', () => {
    const theme = TestBed.inject(Theme);
    theme.choose('dark');
    theme.choose('auto');

    expect(page.dataset['theme']).toBeUndefined();
    expect(localStorage.getItem('theme')).toBeNull();
  });

  it('ignores a remembered value that is not a theme', () => {
    localStorage.setItem('theme', 'purple');

    expect(TestBed.inject(Theme).choice()).toBe('auto');
  });

  it('still switches when the browser blocks storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);

    const theme = TestBed.inject(Theme);
    theme.choose('dark');

    expect(theme.choice()).toBe('dark');
    expect(page.dataset['theme']).toBe('dark');
    vi.restoreAllMocks();
  });
});

function blocked(): never {
  throw new DOMException('Access is denied', 'SecurityError');
}
