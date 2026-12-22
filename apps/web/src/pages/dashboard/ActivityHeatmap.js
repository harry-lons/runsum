import { useState } from 'react';
import SportIcon from './SportIcon';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function parseDay(iso) {
  return new Date(`${iso}T12:00:00`);
}

function mondayIndex(date) {
  return (date.getDay() + 6) % 7;
}

function formatDayLabel(iso) {
  return parseDay(iso).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function dayNumber(iso) {
  return parseDay(iso).getDate();
}

function monthShort(iso) {
  return parseDay(iso).toLocaleDateString(undefined, { month: 'short' });
}

function sportList(cell) {
  return (cell.sports || []).slice(0, 3);
}

function dayDetail(cell) {
  const sports = sportList(cell)
    .map((sport) => sport.label)
    .join(', ');
  const time = cell.moving_time_label || '0m 00s';
  return sports
    ? `${formatDayLabel(cell.date)} · ${time} · ${sports}`
    : `${formatDayLabel(cell.date)} · ${time}`;
}

/**
 * Month calendar for the dashboard window. `days` is oldest first —
 * length comes from the dashboard period, not a hardcoded 28.
 */
export default function ActivityHeatmap({ days, windowDays }) {
  const [tip, setTip] = useState(null);
  const cells = days || [];
  if (!cells.length) {
    return <p className="dash-empty">No days in this window.</p>;
  }

  const lead = mondayIndex(parseDay(cells[0].date));
  const padded = [...Array(lead).fill(null), ...cells];
  while (padded.length % 7 !== 0) padded.push(null);

  const weeks = [];
  for (let i = 0; i < padded.length; i += 7) {
    weeks.push(padded.slice(i, i + 7));
  }

  function showTip(cellDay, event) {
    const rect = event.currentTarget.getBoundingClientRect();
    setTip({
      date: cellDay.date,
      label: formatDayLabel(cellDay.date),
      time: cellDay.moving_time_label || '0m 00s',
      sports: sportList(cellDay).map((sport) => sport.label),
      x: rect.left + rect.width / 2,
      y: rect.top,
    });
  }

  return (
    <div className="heatmap heatmap--calendar">
      <div className="heatmap__dows" aria-hidden="true">
        {WEEKDAYS.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div
        className="heatmap__grid"
        role="group"
        aria-label={`Calendar for the last ${windowDays} days`}
      >
        {weeks.map((week, weekIdx) => (
          <div className="heatmap__week" key={weekIdx}>
            {week.map((cellDay, dayIdx) =>
              cellDay ? (
                <button
                  key={cellDay.date}
                  type="button"
                  className={`heatmap__cell heatmap__cell--${cellDay.level}`}
                  aria-label={dayDetail(cellDay)}
                  onMouseEnter={(event) => showTip(cellDay, event)}
                  onMouseLeave={() => setTip(null)}
                  onFocus={(event) => showTip(cellDay, event)}
                  onBlur={() => setTip(null)}
                >
                  <span className="heatmap__date">
                    {dayNumber(cellDay.date) === 1 || cellDay.date === cells[0].date
                      ? `${monthShort(cellDay.date)} ${dayNumber(cellDay.date)}`
                      : dayNumber(cellDay.date)}
                  </span>
                  {sportList(cellDay).length > 0 ? (
                    <span className="heatmap__sports">
                      {sportList(cellDay).map((sport) => (
                        <SportIcon
                          key={sport.key}
                          sportKey={sport.key}
                          label={sport.label}
                        />
                      ))}
                    </span>
                  ) : null}
                  {cellDay.count > 0 ? (
                    <span className="heatmap__time">{cellDay.moving_time_label}</span>
                  ) : null}
                </button>
              ) : (
                <span
                  key={`pad-${weekIdx}-${dayIdx}`}
                  className="heatmap__cell heatmap__cell--pad"
                />
              )
            )}
          </div>
        ))}
      </div>
      {tip ? (
        <div
          className="heatmap__tooltip"
          role="tooltip"
          style={{ left: tip.x, top: tip.y }}
        >
          <span className="heatmap__tooltip-date">{tip.label}</span>
          <span className="heatmap__tooltip-time">{tip.time}</span>
          {tip.sports.length > 0 ? (
            <span className="heatmap__tooltip-sports">{tip.sports.join(' · ')}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
