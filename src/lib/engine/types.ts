/** Bump when a change to the maths can change a result. Snapshots record the version they used. */
export const ENGINE_VERSION = "1.0.0";

/** The forecast is always 30 fiscal years. Plan year 1 is the first forecast year. */
export const YEARS = 30;

/** Money is integer cents and rates are integer basis points (300 = 3.00%) everywhere. */
export type EngineComponent = {
  id?: string;
  name: string;
  /** Cost of one full replacement in year 1 prices. */
  cost: number;
  /** Useful life in years. */
  ul: number;
  /** Remaining life at the start of year 1. 0 means due in year 1. */
  rul: number;
  /** False for a part that is replaced once only. */
  repeats?: boolean;
  /** Years the first replacement is delayed (positive) or was done early (negative). */
  shift?: number;
  /** Recorded real cost of the first replacement. Not inflated. */
  actual?: number | null;
};

export type Building = {
  /** Reserve balance on the first day of year 1. */
  opening: number;
  inflation: number;
  interest: number;
  components: EngineComponent[];
};

export type SpecialAssessment = { year: number; amount: number };

export type Plan = {
  firstYear: number;
  /** Yearly increase for the first `rampYears` increases, then `thereafter`. */
  increase: number;
  rampYears: number;
  thereafter: number;
  special?: SpecialAssessment[];
};

export type YearRow = {
  year: number;
  opening: number;
  contribution: number;
  special: number;
  interest: number;
  spending: number;
  closing: number;
  ffbStart: number;
  percentFundedStartBps: number | null;
  shortfall: boolean;
  /** The year only works if dues arrive before the bill. */
  timingRisk: boolean;
};

export type Projection = {
  rows: YearRow[];
  endFfb: number;
  endPercentFundedBps: number | null;
  lowestClosing: number;
  lowestYear: number;
  shortfallYears: number[];
  firstShortfallYear: number | null;
};

export type Goal = {
  /** No year may end below this amount. */
  floor: number;
  /** Percent funded to hold from the end of `byYear` to the end of the forecast. */
  percentBps?: number;
  byYear?: number;
};
