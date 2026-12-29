/** What a phase of the project adds to an area. */
export interface Step {
  readonly phase: number;
  readonly adds: string;
}

/** A part of the app that has its own page. */
export interface Area {
  readonly path: string;
  readonly name: string;
  readonly summary: string;
  /** At least one step, the earliest first. */
  readonly plan: readonly [Step, ...Step[]];
}

/** The areas that do not exist yet. Take one out of this list once it does. */
export const PLANNED_AREAS: readonly Area[] = [
  {
    path: 'markets',
    name: 'Markets',
    summary: 'Prices of stocks, currencies and crypto.',
    plan: [
      { phase: 4, adds: 'Price history' },
      { phase: 5, adds: 'A chart that moves with the market' },
      { phase: 6, adds: 'Indicators, such as moving averages, RSI and MACD' },
    ],
  },
  {
    path: 'forecasts',
    name: 'Forecasts',
    summary: 'How likely a currency pair is to rise or fall.',
    plan: [{ phase: 8, adds: 'Forecasts for currency pairs, each one kept and checked later' }],
  },
  {
    path: 'track-record',
    name: 'Track record',
    summary: 'How often the forecasts were right, compared with pure chance.',
    plan: [{ phase: 9, adds: 'Results of past forecasts, a trade journal and backtests' }],
  },
  {
    path: 'portfolio',
    name: 'Portfolio',
    summary: 'A practice portfolio without real money.',
    plan: [{ phase: 10, adds: 'The portfolio, and measures of how much it could lose' }],
  },
];
