import { error } from '@sveltejs/kit';
import { readFilters } from '#lib/filters.js';
import { ClickHouseError } from '#lib/server/clickhouse.js';
import { dashboard } from '#lib/server/queries.js';

export const load = async ({ url }) => {
  const filters = readFilters(url.searchParams);
  try {
    return { filters, ...(await dashboard(filters)) };
  } catch (err) {
    if (err instanceof ClickHouseError) error(503, err.message);
    throw err;
  }
};
