import type { Token } from './theme.svelte';

export const tooltip = (token: Token, extra: object = {}) => ({
  backgroundColor: token('surface'),
  borderColor: token('border'),
  borderWidth: 1,
  padding: [6, 10],
  textStyle: { color: token('text'), fontSize: 12 },
  extraCssText: 'border-radius: 8px; box-shadow: 0 8px 24px rgb(0 0 0 / 0.14);',
  ...extra
});

export const axisLabel = (token: Token) => ({ color: token('text-muted'), fontSize: 11 });

export const splitLine = (token: Token) => ({ lineStyle: { color: token('border') } });
