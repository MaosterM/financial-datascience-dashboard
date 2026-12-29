import { Component, input } from '@angular/core';
import { Area } from './areas';

/** Stands in for an area that is not built yet, and says when it comes. */
@Component({
  selector: 'app-planned-area',
  templateUrl: './planned-area.html',
  styleUrl: './planned-area.css',
})
export class PlannedArea {
  /** The router fills this in from the data of the route. */
  readonly area = input.required<Area>();
}
