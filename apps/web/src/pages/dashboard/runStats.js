import { metersOf, sportOf } from '../../units';

const RUN_SPORTS = new Set(['Run', 'TrailRun', 'VirtualRun']);

export function isRunActivity(activity) {
  return RUN_SPORTS.has(sportOf(activity));
}

export function runTotals(activities) {
  let distance_m = 0;
  let moving_s = 0;
  for (const activity of activities || []) {
    if (!isRunActivity(activity)) continue;
    distance_m += metersOf(activity);
    moving_s += Number(activity.moving_time) || 0;
  }
  return { distance_m, moving_s };
}

function weekStart(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = date.getUTCDay();
  const offset = weekday === 0 ? 6 : weekday - 1;
  date.setUTCDate(date.getUTCDate() - offset);
  return date.toISOString().slice(0, 10);
}

export function weeklyRunPaceRows(activities) {
  const weeks = {};
  for (const activity of activities || []) {
    if (!isRunActivity(activity)) continue;
    const day = (activity.start_date_local || '').slice(0, 10);
    if (!day) continue;
    const key = weekStart(day);
    const row = weeks[key] || { week_start: key, distance_m: 0, moving_s: 0 };
    row.distance_m += metersOf(activity);
    row.moving_s += Number(activity.moving_time) || 0;
    weeks[key] = row;
  }
  return Object.values(weeks).sort((a, b) => a.week_start.localeCompare(b.week_start));
}

export function runHighlights(activities) {
  const runs = (activities || []).filter(isRunActivity);
  if (!runs.length) return [];

  const longest = runs.reduce((best, activity) =>
    metersOf(activity) > metersOf(best) ? activity : best
  );
  const fastest = runs
    .filter((activity) => metersOf(activity) >= 3000 && (Number(activity.moving_time) || 0) > 0)
    .reduce((best, activity) => {
      if (!best) return activity;
      const pace = (Number(activity.moving_time) || 1) / Math.max(metersOf(activity), 1);
      const bestPace = (Number(best.moving_time) || 1) / Math.max(metersOf(best), 1);
      return pace < bestPace ? activity : best;
    }, null);
  const climbiest = runs.reduce((best, activity) =>
    (Number(activity.elevation_m) || 0) > (Number(best.elevation_m) || 0) ? activity : best
  );

  const highlights = [
    {
      label: 'Longest run',
      name: longest.name,
      kind: 'distance',
      distance_m: metersOf(longest),
      id: longest.id,
    },
  ];
  if (fastest) {
    highlights.push({
      label: 'Fastest pace',
      name: fastest.name,
      kind: 'pace',
      distance_m: metersOf(fastest),
      moving_time: Number(fastest.moving_time) || 0,
      id: fastest.id,
    });
  }
  highlights.push({
    label: 'Most elevation',
    name: climbiest.name,
    kind: 'elevation',
    elevation_m: Number(climbiest.elevation_m) || 0,
    id: climbiest.id,
  });
  return highlights;
}
