import type { HandleServerError } from '@sveltejs/kit/hooks';
import { ClickHouseError } from '#lib/server/clickhouse.js';
import { report } from '#lib/server/report.js';

export const handleError: HandleServerError = async ({ kind, error, event }) => {
  if (kind !== 'unknown') return;
  if (error instanceof ClickHouseError) return { message: error.message };
  console.error(error);
  if (import.meta.env.PUBLIC_SENTRY_DSN) await report(error, event);
  return { message: 'Something went wrong in Allsorts itself' };
};
