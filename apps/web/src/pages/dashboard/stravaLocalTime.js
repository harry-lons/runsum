// Strava's start_date_local is the activity's local wall-clock time, but the
// API still appends a Z (or offset) as if the value were UTC. Date() would
// treat that suffix as a real timezone and shift the instant into the
// browser's zone, which can move the calendar day. Drop the suffix and read
// the clock fields as local time so labels match Strava's local date.
export function parseStravaLocalDateTime(iso) {
  if (!iso) return null;
  const match = String(iso).match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?/
  );
  if (!match) return new Date(iso);
  return new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4] || 0),
    Number(match[5] || 0),
    Number(match[6] || 0)
  );
}
