import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { PLANNED_AREAS } from './areas/areas';
import { ThemePicker } from './theme/theme-picker';

/** The frame around every page: name, navigation, theme and footer. */
@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ThemePicker],
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: { '(keydown.escape)': 'closeMenu()' },
})
export class App {
  protected readonly areas = PLANNED_AREAS;
  /** Only matters on small screens. On large ones the menu is always there. */
  protected readonly menuOpen = signal(false);

  private readonly injector = inject(Injector);
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');
  private readonly menuButton = viewChild.required<ElementRef<HTMLElement>>('menuButton');

  constructor() {
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(({ id }) => {
        this.menuOpen.set(false);
        // On the first page, the browser puts the focus at the top itself.
        if (id > 1) afterNextRender(() => this.focusHeading(), { injector: this.injector });
      });
  }

  protected toggleMenu() {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu() {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    this.menuButton().nativeElement.focus();
  }

  protected skipToMain(event: Event) {
    // The link would otherwise leave the page: "#main" is an address of "/".
    event.preventDefault();
    this.main().nativeElement.focus();
  }

  /**
   * A normal link loads a new page, and a screen reader starts reading it. Here
   * the page stays, so nothing would be read and Tab would go on in the menu.
   */
  private focusHeading() {
    const heading = this.main().nativeElement.querySelector('h1');
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}
