import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (value: string | undefined) => value || undefined;

export const variables = defineEnvVars({
  CLICKHOUSE_URL: {
    description: "Plausible's ClickHouse, like http://plausible_events_db:8123/plausible_events_db",
    schema: optional
  },
  PLAUSIBLE_URL: {
    description: 'Your Plausible dashboard, for the link out when one site is picked',
    schema: optional
  }
});
