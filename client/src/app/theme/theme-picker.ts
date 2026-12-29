import { Component, inject } from '@angular/core';
import { Theme, ThemeChoice } from './theme';

@Component({
  selector: 'app-theme-picker',
  templateUrl: './theme-picker.html',
  styleUrl: './theme-picker.css',
})
export class ThemePicker {
  protected readonly theme = inject(Theme);
  protected readonly options: { choice: ThemeChoice; label: string }[] = [
    { choice: 'auto', label: 'Auto' },
    { choice: 'light', label: 'Light' },
    { choice: 'dark', label: 'Dark' },
  ];
}
