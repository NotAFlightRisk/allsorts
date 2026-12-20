class Theme {
  version = $state(0);

  constructor() {
    if (typeof window === 'undefined') return;
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.version++);
  }
}

export const theme = new Theme();

export const token = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

export type Token = typeof token;
