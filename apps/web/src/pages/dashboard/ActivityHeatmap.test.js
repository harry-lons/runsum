import { fireEvent, render, screen } from '@testing-library/react';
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
      sports: i % 4 === 0 ? [{ key: 'run', label: 'Run', moving_s: 2400 }] : [],
    };
  });
}

test('renders one cell per day in the provided window', () => {
  const days = [
    {
      date: '2026-12-21',
      count: 1,
      moving_time_label: '40m 00s',
      level: 2,
      sports: [{ key: 'run', label: 'Run', moving_s: 2400 }],
    },
    { date: '2026-12-22', count: 0, moving_time_label: '0m 00s', level: 0, sports: [] },
  ];
  render(<ActivityHeatmap days={days} windowDays={days.length} />);
  expect(screen.getByRole('group', { name: /last 2 days/i })).toBeInTheDocument();
  expect(document.querySelectorAll('.heatmap__grid .heatmap__cell:not(.heatmap__cell--pad)')).toHaveLength(2);
  expect(screen.getByText('Mon')).toBeInTheDocument();
  expect(screen.getByText('Sun')).toBeInTheDocument();
  expect(screen.queryByText('Less')).not.toBeInTheDocument();
  expect(screen.queryByText('More')).not.toBeInTheDocument();
});

test('shows the date and moving time when a day is hovered', () => {
  const days = [
    {
      date: '2026-12-21',
      count: 1,
      moving_time_label: '40m 00s',
      level: 2,
      sports: [{ key: 'run', label: 'Run', moving_s: 2400 }],
    },
    { date: '2026-12-22', count: 0, moving_time_label: '0m 00s', level: 0, sports: [] },
  ];
  render(<ActivityHeatmap days={days} windowDays={days.length} />);
  fireEvent.mouseEnter(screen.getByRole('button', { name: /Mon, Dec 21 · 40m 00s · Run/ }));
  const tip = screen.getByRole('tooltip');
  expect(tip).toHaveTextContent('Mon, Dec 21');
  expect(tip).toHaveTextContent('40m 00s');
  expect(tip).toHaveTextContent('Run');
});

test('renders sport icons for the sports on that day', () => {
  const days = [
    {
      date: '2026-12-21',
      count: 3,
      moving_time_label: '2h 10m',
      level: 3,
      sports: [
        { key: 'run', label: 'Run', moving_s: 3600 },
        { key: 'lift', label: 'Lift', moving_s: 2400 },
        { key: 'volleyball', label: 'Volleyball', moving_s: 1800 },
      ],
    },
  ];
  render(<ActivityHeatmap days={days} windowDays={1} />);
  const cell = screen.getByRole('button', { name: /Run, Lift, Volleyball/ });
  expect(cell.querySelectorAll('.heatmap__sport')).toHaveLength(3);
});

test('calls onSelectDay when a calendar day is clicked', () => {
  const onSelectDay = jest.fn();
  const days = [
    {
      date: '2026-12-21',
      count: 1,
      moving_time_label: '40m 00s',
      level: 2,
      sports: [{ key: 'run', label: 'Run', moving_s: 2400 }],
    },
    { date: '2026-12-22', count: 0, moving_time_label: '0m 00s', level: 0, sports: [] },
  ];
  render(
    <ActivityHeatmap
      days={days}
      windowDays={days.length}
      onSelectDay={onSelectDay}
      selectedDay="2026-12-21"
    />
  );
  const restDay = screen.getByRole('button', { name: /Tue, Dec 22/ });
  fireEvent.click(restDay);
  expect(onSelectDay).toHaveBeenCalledWith('2026-12-22');
  expect(screen.getByRole('button', { name: /Mon, Dec 21/ })).toHaveAttribute('aria-pressed', 'true');
});

test('renders every day of a longer dashboard window', () => {
  const days = daysFrom('2026-11-25', 28);
  render(<ActivityHeatmap days={days} windowDays={days.length} />);
  expect(screen.getByRole('group', { name: /last 28 days/i })).toBeInTheDocument();
  expect(document.querySelectorAll('.heatmap__grid .heatmap__cell:not(.heatmap__cell--pad)')).toHaveLength(28);
  expect(screen.getByText('Nov 25')).toBeInTheDocument();
  expect(screen.getByText('Dec 1')).toBeInTheDocument();
});
