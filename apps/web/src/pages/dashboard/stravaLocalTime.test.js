import { parseStravaLocalDateTime } from './stravaLocalTime';

test('keeps Strava local wall time on the same calendar day', () => {
  const parsed = parseStravaLocalDateTime('2026-12-05T06:30:00Z');
  expect(parsed.getFullYear()).toBe(2026);
  expect(parsed.getMonth()).toBe(11);
  expect(parsed.getDate()).toBe(5);
  expect(parsed.getHours()).toBe(6);
  expect(parsed.getMinutes()).toBe(30);
});

test('reads an early local morning without shifting the date', () => {
  const parsed = parseStravaLocalDateTime('2026-12-05T00:45:00Z');
  expect(parsed.getDate()).toBe(5);
  expect(parsed.getHours()).toBe(0);
  expect(parsed.getMinutes()).toBe(45);
});
