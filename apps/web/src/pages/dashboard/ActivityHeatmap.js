import { useState } from 'react';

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

function monthStartInWeek(week) {
  return week.find((cell) => cell && parseDay(cell.date).getDate() === 1) || null;
}

function monthLabel(iso) {
  return parseDay(iso).toLocaleDateString(undefined, { month: 'short' });
}

function cellSizeForWeeks(weekCount) {
  if (weekCount <= 8) return 28;
  if (weekCount <= 14) return 18;
  return 12;
}

function dayDetail(cell) {
  return `${formatDayLabel(cell.date)} · ${cell.moving_time_label || '0m 00s'}`;
}

/**
 * GitHub-style day grid. `days` is the full window, oldest first —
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

  const cell = cellSizeForWeeks(weeks.length);
  const gap = cell >= 28 ? 6 : cell >= 18 ? 4 : 3;

  function showTip(cellDay, event) {
    const rect = event.currentTarget.getBoundingClientRect();
    setTip({
      date: cellDay.date,
      label: formatDayLabel(cellDay.date),
      time: cellDay.moving_time_label || '0m 00s',
      x: rect.left + rect.width / 2,
      y: rect.top,
    });
  }

  return (
    <div
      className="heatmap"
      style={{
        '--heatmap-cell': `${cell}px`,
        '--heatmap-gap': `${gap}px`,
      }}
    >
      <div className="heatmap__body">
        <div className="heatmap__axis">
          <div className="heatmap__month-spacer" aria-hidden="true" />
          <div className="heatmap__dows" aria-hidden="true">
            {WEEKDAYS.map((label, idx) => (
              <span key={label}>{idx % 2 === 0 ? label : ''}</span>
            ))}
          </div>
        </div>
        <div className="heatmap__plot">
          <div className="heatmap__months" aria-hidden="true">
            {weeks.map((week, weekIdx) => {
              const start = monthStartInWeek(week);
              const first = week.find(Boolean);
              const label = start
                ? monthLabel(start.date)
                : weekIdx === 0 && first
                  ? monthLabel(first.date)
                  : '';
              return (
                <span key={weekIdx} className="heatmap__month">
                  {label}
                </span>
              );
            })}
          </div>
          <div
            className="heatmap__grid"
            role="group"
            aria-label={`Activity heatmap for the last ${windowDays} days`}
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
                    />
                  ) : (
                    <span key={`pad-${weekIdx}-${dayIdx}`} className="heatmap__cell heatmap__cell--pad" />
                  )
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      {tip ? (
        <div
          className="heatmap__tooltip"
          role="tooltip"
          style={{ left: tip.x, top: tip.y }}
        >
          <span className="heatmap__tooltip-date">{tip.label}</span>
          <span className="heatmap__tooltip-time">{tip.time}</span>
        </div>
      ) : null}
    </div>
  );
}
