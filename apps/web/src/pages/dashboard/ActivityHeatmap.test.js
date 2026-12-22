import { render, screen } from '@testing-library/react';
import ActivityHeatmap from './ActivityHeatmap';

function daysFrom(startIso, length) {
  const start = new Date(`${startIso}T12:00:00Z`);
  return Array.from({ length }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    return {
      date: d.toISOString().slice(0, 10),
      count: i % 4 === 0 ? 1 : 0,
      moving_time_label: i % 4 === 0 ? '40m 00s' : '0m 00s',
      level: i % 4 === 0 ? 2 : 0,
    };
  });
}

test('renders one cell per day in the provided window', () => {
  const days = [
    { date: '2026-12-21', count: 1, moving_time_label: '40m 00s', level: 2 },
    { date: '2026-12-22', count: 0, moving_time_label: '0m 00s', level: 0 },
  ];
  render(<ActivityHeatmap days={days} windowDays={days.length} />);
  expect(screen.getByRole('img', { name: /last 2 days/i })).toBeInTheDocument();
  expect(screen.getByTitle(/Mon, Dec 21 · 1 session · 40m 00s/)).toBeInTheDocument();
  expect(document.querySelectorAll('.heatmap__grid .heatmap__cell:not(.heatmap__cell--pad)')).toHaveLength(2);
});

test('renders every day of a longer dashboard window', () => {
  const days = daysFrom('2026-11-25', 28);
  render(<ActivityHeatmap days={days} windowDays={days.length} />);
  expect(screen.getByRole('img', { name: /last 28 days/i })).toBeInTheDocument();
  expect(document.querySelectorAll('.heatmap__grid .heatmap__cell:not(.heatmap__cell--pad)')).toHaveLength(28);
  expect(screen.getByText('Nov')).toBeInTheDocument();
  expect(screen.getByText('Dec')).toBeInTheDocument();
});
