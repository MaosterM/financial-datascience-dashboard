import { DOCUMENT, inject, Service, signal } from '@angular/core';

export type ThemeChoice = 'auto' | 'light' | 'dark';

// index.html reads the same key before Angular starts.
const STORAGE_KEY = 'theme';

/** Which colours the page uses: those the device asks for, or one fixed theme. */
@Service()
export class Theme {
  private readonly page = inject(DOCUMENT).documentElement;
  private readonly current = signal(remembered());

  readonly choice = this.current.asReadonly();

  constructor() {
    this.show(this.choice());
  }

  choose(choice: ThemeChoice) {
    this.current.set(choice);
    this.show(choice);
    remember(choice);
  }

  /** The colours in styles.css depend on this attribute. */
  private show(choice: ThemeChoice) {
    if (choice === 'auto') delete this.page.dataset['theme'];
    else this.page.dataset['theme'] = choice;
  }
}

// Reading or writing storage throws if the browser blocks it. The theme then
// still works, but only until the page is closed.
function remembered(): ThemeChoice {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : 'auto';
  } catch {
    return 'auto';
  }
}

function remember(choice: ThemeChoice) {
  try {
    if (choice === 'auto') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // Nothing to do: see above.
  }
}
