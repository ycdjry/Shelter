// The chart, read once, for everything that needs it (in the page, and in Node for scripts/camsim.mjs).
const url = new URL('../level/chart.json', import.meta.url);
export const CHART = typeof window === 'undefined' ? JSON.parse((await import('node:fs')).readFileSync(url, 'utf8')) : await fetch(url, { cache: 'no-cache' }).then(r => r.json());
