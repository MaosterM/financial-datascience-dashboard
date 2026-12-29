import { inject, Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

/** Puts "Markets | Fallibull" in the browser tab, from the title of the route. */
@Injectable()
export class PageTitle extends TitleStrategy {
  private readonly title = inject(Title);

  override updateTitle(state: RouterStateSnapshot) {
    const page = this.buildTitle(state);
    this.title.setTitle(page ? `${page} | Fallibull` : 'Fallibull');
  }
}
