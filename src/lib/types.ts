export type Interval = 'hour' | 'day' | 'week' | 'month';

export interface Site {
  id: number;
  domain: string;
}

export interface Counts {
  visitors: number;
  visits: number;
  pageviews: number;
}

export type Metric = keyof Counts;

export interface Traffic {
  buckets: string[];
  interval: Interval;
  totals: Record<number, { now: Counts; before: Counts }>;
  series: Record<number, Record<Metric, number[]>>;
  previous: Record<Metric, number[]> | null;
}

export interface Ranked {
  key: string;
  visitors: number;
  before?: number;
}

export interface Page {
  site: number;
  path: string;
  visitors: number;
  views: number;
  time: number | null;
  scroll: number | null;
  before?: number;
}

export interface Change {
  key: string;
  site?: number;
  now: number;
  before: number;
}

export interface Goal {
  name: string;
  visitors: number;
  events: number;
  rate: number;
}

export interface Pick {
  name: string;
  seriesName?: string;
  dataIndex: number;
  dataType?: string;
  data?: unknown;
}

export interface Entry {
  path: string;
  visits: number;
  bounceRate: number;
}
