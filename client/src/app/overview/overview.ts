import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PLANNED_AREAS } from '../areas/areas';

@Component({
  selector: 'app-overview',
  imports: [RouterLink],
  templateUrl: './overview.html',
  styleUrl: './overview.css',
})
export class Overview {
  protected readonly areas = PLANNED_AREAS;
}
