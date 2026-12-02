export type StripState = 'UP' | 'DOWN' | 'DEGRADED' | 'RECOVERING' | 'MAINTENANCE' | 'UNKNOWN';

export interface StripItem {
  time: string | number | Date;
  end?: string | number | Date | null;
  state: string;
  value?: number | null;
  [extra: string]: unknown;
}

export interface StripBucket<T extends StripItem = StripItem> {
  index: number;
  from: number;
  items: T[];
  worst: T;
  state: StripState;
  counts: Partial<Record<StripState, number>>;
  start: number;
  end: number;
  value: { min: number; max: number; avg: number } | null;
}

export interface StripLabels<T extends StripItem = StripItem> {
  range?: (startMs: number, endMs: number) => string;
  state?: (state: StripState) => string;
  value?: (value: StripBucket<T>['value']) => string;
  count?: (n: number) => string;
  summary?: (items: T[]) => string;
}

export interface StripOptions<T extends StripItem = StripItem> {
  items?: T[];
  label?: string;
  labels?: StripLabels<T>;
  minBarPx?: number;
  gapPx?: number;
  maxBars?: number;
  onSelect?: (bucket: StripBucket<T> | null) => void;
}

export interface StatusStripApi<T extends StripItem = StripItem> {
  update(options: StripOptions<T>): void;
  select(index: number | null): void;
  readonly buckets: StripBucket<T>[];
  readonly selected: StripBucket<T> | null;
  destroy(): void;
}

export function normalizeState(state: unknown): StripState;
export function bucketCount(itemCount: number, widthPx: number, options?: { minBarPx?: number; gapPx?: number; maxBars?: number }): number;
export function bucketItems<T extends StripItem>(items: T[], count: number): StripBucket<T>[];
export function createStatusStrip<T extends StripItem = StripItem>(root: HTMLElement, options?: StripOptions<T>): StatusStripApi<T>;
