import { freshSchedule, localDay, reward, schedule, streaks } from '../src/db/progress';

test('review intervals respond to the actual grade', () => {
  const now = 1_000;
  const initial = schedule(freshSchedule, 'Good', now);
  expect(initial).toMatchObject({ repetitions: 1, interval: 1, due: now + 86_400_000 });
  const easy = schedule(initial, 'Easy', initial.due);
  expect(easy.interval).toBeGreaterThan(initial.interval);
  expect(easy.ease).toBeGreaterThan(initial.ease);
  expect(schedule(easy, 'Again', now)).toMatchObject({ repetitions: 0, due: now + 600_000 });
});
test('streaks count calendar dates and deduplicate days', () => {
  const now = new Date(2026, 11, 10, 22, 30).getTime();
  expect(localDay(now)).toBe('2026-12-10');
  expect(streaks(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-08', '2026-12-09', '2026-12-09'], now)).toEqual({ current: 2, longest: 3 });
  expect(streaks(['2026-12-08'], now).current).toBe(0);
});
test('XP follows correct answers and caps the combo bonus', () => {
  expect(reward(false, 30)).toBe(0);
  expect(reward(true, 1)).toBe(10);
  expect(reward(true, 3)).toBe(12);
  expect(reward(true, 50)).toBe(20);
});
