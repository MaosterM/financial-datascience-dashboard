import { Routes } from '@angular/router';
import { PLANNED_AREAS } from './areas/areas';
import { PlannedArea } from './areas/planned-area';
import { NotFound } from './not-found/not-found';
import { Overview } from './overview/overview';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: Overview },
  ...PLANNED_AREAS.map((area) => ({
    path: area.path,
    title: area.name,
    component: PlannedArea,
    data: { area },
  })),
  // Keep this one last: it matches every address.
  { path: '**', title: 'Page not found', component: NotFound },
];
