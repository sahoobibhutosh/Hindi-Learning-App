export type Grade = 'Again' | 'Hard' | 'Good' | 'Easy';
export type Schedule = { repetitions: number; ease: number; interval: number; due: number };
export const freshSchedule: Schedule = { repetitions: 0, ease: 2.5, interval: 0, due: 0 };
const day = 86_400_000;

export function schedule(previous: Schedule, grade: Grade, now: number): Schedule {
  if (grade === 'Again') return { repetitions: 0, ease: Math.max(1.3, previous.ease - 0.2), interval: 0, due: now + 600_000 };
  const ease = Math.max(1.3, previous.ease + (grade === 'Hard' ? -0.15 : grade === 'Easy' ? 0.15 : 0));
  const initial = grade === 'Easy' ? 3 : 1;
  const interval = previous.interval === 0 ? initial : Math.max(previous.interval + 1, Math.round(previous.interval * (grade === 'Hard' ? 1.2 : ease)));
  return { repetitions: previous.repetitions + 1, ease, interval, due: now + interval * day };
}

export function localDay(time: number) {
  const date = new Date(time);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

export function streaks(activity: string[], now = Date.now()) {
  const days = [...new Set(activity)].sort();
  const ordinal = (key: string) => Date.parse(key) / day;
  let longest = 0;
  let run = 0;
  let last = -Infinity;
  for (const key of days) {
    const next = ordinal(key);
    run = next === last + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    last = next;
  }
  const latest = ordinal(localDay(now)) - last;
  return { current: latest <= 1 ? run : 0, longest };
}

export function reward(correct: boolean, combo: number) {
  return correct ? 10 + (combo >= 3 ? Math.min(10, (combo - 2) * 2) : 0) : 0;
}
