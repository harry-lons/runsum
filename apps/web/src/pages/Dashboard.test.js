import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../AuthContext';
import Dashboard from './Dashboard';
import { DASHBOARD_WINDOW_DAYS } from './dashboard/period';

beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.matchMedia = window.matchMedia || (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  Element.prototype.scrollIntoView = jest.fn();
});

beforeEach(() => {
  localStorage.setItem('runsum-units', 'imperial');
});

jest.mock('./dashboard/WeeklyChart', () => () => <div data-testid="weekly-chart" />);
jest.mock('./dashboard/PaceChart', () => () => <div data-testid="pace-chart" />);
jest.mock('./dashboard/ActivityHeatmap', () => ({ windowDays, onSelectDay }) => (
  <div data-testid="activity-heatmap">
    heatmap {windowDays}
    <button type="button" onClick={() => onSelectDay?.('2026-11-22')}>
      Show Nov 22
    </button>
    <button type="button" onClick={() => onSelectDay?.('2026-11-21')}>
      Show Nov 21
    </button>
  </div>
));

const sample = {
  success: true,
  window_days: 28,
  heatmap: [
    { date: '2026-11-21', count: 0, moving_s: 0, moving_time_label: '0m 00s', distance_mi: 0, level: 0 },
    { date: '2026-11-22', count: 1, moving_s: 3200, moving_time_label: '53m 20s', distance_mi: 7.1, level: 3 },
  ],
  as_of: '2026-11-23T20:00:00+00:00',
  mock: true,
  summary: {
    activity_count: 12,
    run_count: 10,
    distance_m: 68558.0544,
    distance_mi: 42.6,
    moving_time_label: '5h 12m',
    moving_time_s: 18720,
    run_distance_m: 16093.44,
    run_moving_s: 4620,
    avg_run_pace: '7:42',
    elevation_m: 365.8,
    elevation_ft: 1200,
    active_days: 1,
    sessions: [
      { key: 'run', count: 10, label: '10 runs' },
      { key: 'ride', count: 2, label: '2 rides' },
      { key: 'lift', count: 1, label: '1 lift' },
      { key: 'volleyball', count: 3, label: '3 Volleyball sessions' },
    ],
  },
  weekly: [
    { week_start: '2026-11-03', distance_mi: 10.2, run_distance_mi: 10.2, activities: 3, avg_run_pace: '7:50' },
    { week_start: '2026-11-10', distance_mi: 14.1, run_distance_mi: 12.0, activities: 4, avg_run_pace: '7:35' },
    { week_start: '2026-11-17', distance_mi: 18.3, run_distance_mi: 16.0, activities: 5, avg_run_pace: '7:40' },
  ],
  recent: [
    {
      id: 1,
      name: 'Tempo — Riverside',
      type: 'Run',
      start_date_local: '2026-11-22T07:00:00Z',
      distance_m: 11426.3424,
      distance_mi: 7.1,
      moving_time: 3200,
      moving_time_label: '53m 20s',
      average_speed_mps: 3.5707,
      pace: '7:30',
      elevation_m: 36.6,
      elevation_ft: 120,
      strava_url: 'https://www.strava.com/activities/1',
    },
    {
      id: 3,
      name: 'Commute',
      type: 'Ride',
      start_date_local: '2026-11-22T17:00:00Z',
      distance_m: 21529.4,
      distance_mi: 13.38,
      moving_time: 3195,
      moving_time_label: '53m 15s',
      average_speed_mps: 6.737,
      pace: null,
      elevation_m: 90.9,
      elevation_ft: 298,
      strava_url: 'https://www.strava.com/activities/3',
    },
  ],
  highlights: [{ label: 'Longest run', name: 'Long run', kind: 'distance', distance_m: 26071.3728, value: '16.2 mi', id: 2 }],
  sport_mix: [
    { type: 'Run', count: 10, distance_m: 64373.76, distance_mi: 40 },
    { type: 'Ride', count: 2, distance_m: 4184.2944, distance_mi: 2.6 },
  ],
  athlete: { first_name: 'Alex', last_name: 'Runner', id: 900001 },
};

function wrap(ui) {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <AuthContext.Provider
        value={{
          isAuthenticated: true,
          authReady: true,
          firstName: 'Alex',
          logout: jest.fn(),
        }}
      >
        {ui}
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

test('renders dashboard metrics from API payload', async () => {
  global.fetch = jest.fn(() =>
    Promise.resolve({
      ok: true,
      json: async () => sample,
    })
  );

  wrap(<Dashboard />);

  await waitFor(() => {
    expect(screen.getByText(/Alex's last 28 days/i)).toBeInTheDocument();
  });
  expect(screen.getByText(/10 runs · 2 rides · 1 lift · 3 Volleyball sessions/)).toBeInTheDocument();
  expect(screen.getByText('1/28')).toBeInTheDocument();
  expect(screen.getByText('Days active')).toBeInTheDocument();
  expect(screen.getByText('42.6')).toBeInTheDocument();
  expect(screen.getByText('7:42')).toBeInTheDocument();
  expect(screen.getByText(/Tempo — Riverside/)).toBeInTheDocument();
  expect(screen.getByText('Speed')).toBeInTheDocument();
  expect(screen.getByText('7:31 / mi')).toBeInTheDocument();
  expect(screen.getByText('15.1 mph')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /switch to metric units/i })).toBeInTheDocument();
  expect(screen.getByRole('navigation', { name: /primary/i })).toBeInTheDocument();
  expect(screen.getByText('Dashboard')).toBeInTheDocument();
  expect(screen.getByText('Lookback')).toBeInTheDocument();
  expect(global.fetch.mock.calls[0][0]).toContain(`/api/dashboard?days=${DASHBOARD_WINDOW_DAYS}`);
  expect(screen.getByRole('heading', { name: 'Calendar' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Activity' })).not.toBeInTheDocument();
  expect(screen.getByTestId('activity-heatmap')).toHaveTextContent(`heatmap ${DASHBOARD_WINDOW_DAYS}`);
  expect(screen.getByText(/days with a session/)).toHaveTextContent('1 of 28 days with a session');
  expect(screen.getByRole('button', { name: /switch to dark mode/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /Nov 22/ })).toBeInTheDocument();
  expect(screen.getAllByText('Sun, Nov 22').length).toBeGreaterThan(1);
});

test('keeps an early Strava local start on the same list day', async () => {
  global.fetch = jest.fn(() =>
    Promise.resolve({
      ok: true,
      json: async () => ({
        ...sample,
        recent: [
          {
            ...sample.recent[0],
            name: 'Night Ride',
            type: 'Ride',
            start_date_local: '2026-12-05T06:30:00Z',
          },
        ],
      }),
    })
  );

  wrap(<Dashboard />);

  await waitFor(() => {
    expect(screen.getByText('Night Ride')).toBeInTheDocument();
  });
  expect(screen.getByRole('heading', { name: /Dec 5/ })).toBeInTheDocument();
  expect(screen.getAllByText('Sat, Dec 5').length).toBeGreaterThan(1);
  expect(screen.queryByText('Fri, Dec 4')).not.toBeInTheDocument();
});

test('scrolls to the selected calendar day in the activity list', async () => {
  global.fetch = jest.fn(() =>
    Promise.resolve({
      ok: true,
      json: async () => sample,
    })
  );

  wrap(<Dashboard />);

  await waitFor(() => {
    expect(screen.getByText(/Tempo — Riverside/)).toBeInTheDocument();
  });

  fireEvent.click(screen.getByRole('button', { name: 'Show Nov 22' }));
  await waitFor(() => {
    expect(document.getElementById('day-2026-11-22')).toHaveClass('is-selected');
  });
  expect(Element.prototype.scrollIntoView).toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Show Nov 21' }));
  await waitFor(() => {
    expect(screen.getByText(/No activities on/)).toBeInTheDocument();
  });
});

test('switches recent speed and distance to metric units', async () => {
  global.fetch = jest.fn(() =>
    Promise.resolve({
      ok: true,
      json: async () => sample,
    })
  );

  wrap(<Dashboard />);

  await waitFor(() => {
    expect(screen.getByText(/Tempo — Riverside/)).toBeInTheDocument();
  });

  fireEvent.click(screen.getByRole('button', { name: /switch to metric units/i }));

  await waitFor(() => {
    expect(screen.getByText('4:40 / km')).toBeInTheDocument();
  });
  expect(screen.getByText('24.3 km/h')).toBeInTheDocument();
  expect(screen.getByText('Kilometers')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /switch to imperial units/i })).toBeInTheDocument();
});

test('shows empty state when there are no activities', async () => {
  global.fetch = jest.fn(() =>
    Promise.resolve({
      ok: true,
      json: async () => ({
        ...sample,
        summary: { ...sample.summary, activity_count: 0, run_count: 0, distance_mi: 0 },
        recent: [],
        weekly: [],
        highlights: [],
      }),
    })
  );

  wrap(<Dashboard />);

  await waitFor(() => {
    expect(screen.getByText(/no recent activity/i)).toBeInTheDocument();
  });
});
