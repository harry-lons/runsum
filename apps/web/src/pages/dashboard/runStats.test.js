import { runHighlights, runTotals, weeklyRunPaceRows } from './runStats';

const activities = [
  {
    id: 1,
    name: 'Tempo',
    type: 'Run',
    start_date_local: '2026-12-22T09:00:00Z',
    distance_m: 4000,
    moving_time: 1080,
    elevation_m: 20,
  },
  {
    id: 2,
    name: 'Long run',
    type: 'TrailRun',
    start_date_local: '2026-12-21T09:00:00Z',
    distance_m: 12000,
    moving_time: 4200,
    elevation_m: 180,
  },
  {
    id: 3,
    name: 'Commute',
    type: 'Ride',
    start_date_local: '2026-12-21T17:00:00Z',
    distance_m: 8000,
    moving_time: 1500,
    elevation_m: 40,
  },
];

test('totals only count runs', () => {
  expect(runTotals(activities)).toEqual({ distance_m: 16000, moving_s: 5280 });
});

test('weekly pace rows group runs by local Monday', () => {
  expect(weeklyRunPaceRows(activities)).toEqual([
    { week_start: '2026-12-21', distance_m: 16000, moving_s: 5280 },
  ]);
});

test('highlights use distance and moving time without a formatted pace', () => {
  const highlights = runHighlights(activities);
  expect(highlights.map((row) => row.kind)).toEqual(['distance', 'pace', 'elevation']);
  expect(highlights[1].distance_m).toBe(4000);
  expect(highlights[1].moving_time).toBe(1080);
  expect(highlights[1]).not.toHaveProperty('value');
});
