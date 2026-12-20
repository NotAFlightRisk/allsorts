import { json } from '@sveltejs/kit';
import { query } from '#lib/server/clickhouse.js';
import { missingColumns } from '#lib/server/queries.js';

export const GET = async () => {
  try {
    await query('SELECT 1');
    const missing = await missingColumns();
    return json({ ok: !missing.length, missing }, { status: missing.length ? 503 : 200 });
  } catch (err) {
    return json({ ok: false, error: (err as Error).message }, { status: 503 });
  }
};
