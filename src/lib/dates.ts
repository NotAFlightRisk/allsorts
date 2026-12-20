const day = 86_400_000;

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const utc = (date: string) => Date.parse(`${date}T00:00:00Z`);
export const monthStart = (date: string) => `${date.slice(0, 8)}01`;
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / day);
export const addDays = (date: string, days: number) => iso(utc(date) + days * day);

export function addMonths(date: string, months: number) {
  const [year, month, dayOfMonth] = date.split('-').map(Number);
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return iso(Date.UTC(year, month - 1 + months, Math.min(dayOfMonth, last)));
}

export const monthEnd = (date: string) => addDays(addMonths(monthStart(date), 1), -1);
