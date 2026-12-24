import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../AuthContext';
import AppNav from './std/AppNav';
import { fetchDashboard } from './dashboard/dashboardApi';
import { DASHBOARD_WINDOW_DAYS } from './dashboard/period';
import WeeklyChart from './dashboard/WeeklyChart';
import PaceChart from './dashboard/PaceChart';
import ActivityHeatmap from './dashboard/ActivityHeatmap';
import { runHighlights, runTotals } from './dashboard/runStats';
import { parseStravaLocalDateTime } from './dashboard/stravaLocalTime';
import {
  distanceUnit,
  elevationMetersOf,
  formatDistance,
  formatDistanceValue,
  formatElevation,
  formatHighlightValue,
  formatPace,
  formatSportSpeed,
  highlightLabel,
  metersOf,
  useUnits,
} from '../units';

function formatActivityDate(iso) {
  if (!iso) return '';
  const d = parseStravaLocalDateTime(iso);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function activityDay(iso) {
  return (iso || '').slice(0, 10);
}

function formatDayHeading(isoDate) {
  return formatActivityDate(`${isoDate}T12:00:00`);
}

function groupActivitiesByDay(activities) {
  const groups = [];
  for (const activity of activities || []) {
    const date = activityDay(activity.start_date_local);
    const last = groups[groups.length - 1];
    if (!last || last.date !== date) {
      groups.push({ date, activities: [activity] });
    } else {
      last.activities.push(activity);
    }
  }
  return groups;
}

function scrollBelowNav(node) {
  if (!node) return;
  const nav = document.querySelector('.app-nav');
  const offset = (nav?.getBoundingClientRect().height || 0) + 12;
  node.style.scrollMarginTop = `${offset}px`;
  node.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function Dashboard() {
  const auth = useContext(AuthContext);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedDay, setSelectedDay] = useState(null);
  const [dayJump, setDayJump] = useState(0);
  const dayRefs = useRef({});
  const units = useUnits();

  const retry = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  const showDay = useCallback((date) => {
    setSelectedDay(date);
    setDayJump((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!selectedDay) return;
    const target = dayRefs.current[selectedDay] || dayRefs.current.feed;
    scrollBelowNav(target);
  }, [selectedDay, dayJump]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!auth?.authReady) return;
      if (!auth?.isAuthenticated) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const payload = await fetchDashboard(DASHBOARD_WINDOW_DAYS);
        if (!cancelled) setData(payload);
      } catch (err) {
        if (!cancelled) setError(err.message || 'Could not load dashboard');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [auth?.authReady, auth?.isAuthenticated, reloadKey]);

  const summary = data?.summary;
  const name = auth?.firstName || data?.athlete?.first_name || '';
  const waitingOnAuth = !auth?.authReady;
  const runs = runTotals(data?.recent);
  const highlights = runHighlights(data?.recent);

  return (
    <div className="dashboard-page">
      <AppNav />

      <main className="dashboard">
        {(waitingOnAuth || loading) && (
          <div className="dashboard__state" role="status">
            Loading training…
          </div>
        )}

        {!waitingOnAuth && !loading && error && (
          <div className="dashboard__state dashboard__state--error" role="alert">
            <p>{error}</p>
            <button type="button" className="dashboard__retry" onClick={retry}>
              Try again
            </button>
          </div>
        )}

        {!waitingOnAuth && !loading && !error && data && summary?.activity_count === 0 && (
          <div className="dashboard__state">
            <h1 className="dashboard__title">No recent activity</h1>
            <p className="dashboard__lede">
              Nothing in the last {data.window_days} days. Open Lookback for a custom range, or sync a workout on Strava.
            </p>
          </div>
        )}

        {!waitingOnAuth && !loading && !error && data && summary?.activity_count > 0 && (
          <>
            <header className="dashboard__intro">
              <p className="dashboard__eyebrow">Training</p>
              <h1 className="dashboard__title">
                {name ? `${name}'s last ${data.window_days} days` : `Last ${data.window_days} days`}
              </h1>
              <p className="dashboard__lede">
                {(summary.sessions || [])
                  .map((session) => session.label)
                  .join(' · ')}
                {data.mock ? ' · demo data' : ''}
              </p>
            </header>

            <section className="dashboard__kpis" aria-label="Summary">
              <div className="dashboard__kpi">
                <div className="dashboard__kpi-value">{formatDistanceValue(metersOf(summary), units)}</div>
                <div className="dashboard__kpi-label">{units === 'metric' ? 'Kilometers' : 'Miles'}</div>
              </div>
              <div className="dashboard__kpi">
                <div className="dashboard__kpi-value">
                  {runs.distance_m
                    ? formatPace(runs.distance_m, runs.moving_s, units).replace(` / ${distanceUnit(units)}`, '')
                    : '—'}
                </div>
                <div className="dashboard__kpi-label">Avg run pace /{distanceUnit(units)}</div>
              </div>
              <div className="dashboard__kpi">
                <div className="dashboard__kpi-value">{summary.moving_time_label}</div>
                <div className="dashboard__kpi-label">Moving time</div>
              </div>
              <div className="dashboard__kpi">
                <div className="dashboard__kpi-value">
                  {summary.active_days != null
                    ? `${summary.active_days}/${data.window_days || DASHBOARD_WINDOW_DAYS}`
                    : '—'}
                </div>
                <div className="dashboard__kpi-label">Days active</div>
              </div>
            </section>

            <section className="dashboard__section">
              <h2 className="dashboard__section-title">Calendar</h2>
              <div className="heatmap-panel">
                <ActivityHeatmap
                  days={data.heatmap}
                  windowDays={data.window_days || DASHBOARD_WINDOW_DAYS}
                  selectedDay={selectedDay}
                  onSelectDay={showDay}
                />
                <p className="heatmap-panel__meta">
                  <strong>
                    {(data.heatmap || []).filter((day) => day.count > 0).length}
                  </strong>
                  {' of '}
                  {data.window_days || DASHBOARD_WINDOW_DAYS}
                  {' days with a session'}
                </p>
              </div>
            </section>

            <section className="dashboard__section">
              <h2 className="dashboard__section-title">Weekly distance</h2>
              <WeeklyChart weekly={data.weekly} units={units} />
            </section>

            <section className="dashboard__section">
              <h2 className="dashboard__section-title">Run pace trend</h2>
              <PaceChart recent={data.recent} units={units} />
            </section>

            <section
              className="dashboard__section"
              ref={(node) => {
                dayRefs.current.feed = node;
              }}
            >
              <h2 className="dashboard__section-title">Recent</h2>
              {selectedDay && !(data.recent || []).some((act) => activityDay(act.start_date_local) === selectedDay) ? (
                <p
                  className="dash-feed__empty-day"
                  ref={(node) => {
                    dayRefs.current[selectedDay] = node;
                  }}
                >
                  No activities on {formatDayHeading(selectedDay)}.
                </p>
              ) : null}
              <div className="dash-feed__head" aria-hidden="true">
                <span>Date</span>
                <span>Activity</span>
                <span className="dash-feed__num">Dist</span>
                <span className="dash-feed__num">Speed</span>
                <span className="dash-feed__num">Time</span>
              </div>
              <div className="dash-feed">
                {groupActivitiesByDay(data.recent).map((group) => (
                  <div
                    key={group.date}
                    id={`day-${group.date}`}
                    className={`dash-feed__day${selectedDay === group.date ? ' is-selected' : ''}`}
                    ref={(node) => {
                      dayRefs.current[group.date] = node;
                    }}
                  >
                    <h3 className="dash-feed__day-title">{formatDayHeading(group.date)}</h3>
                    <ul className="dash-feed__list">
                      {group.activities.map((act) => (
                        <li key={act.id}>
                          <Link className="dash-feed__row" to={`/activity/${act.id}`}>
                            <span className="dash-feed__date">{formatActivityDate(act.start_date_local)}</span>
                            <span className="dash-feed__main">
                              <span className="dash-feed__name">{act.name}</span>
                              <span className="dash-feed__type">{act.type}</span>
                            </span>
                            <span className="dash-feed__num">{formatDistance(metersOf(act), units, 2)}</span>
                            <span className="dash-feed__num">{formatSportSpeed(act, units)}</span>
                            <span className="dash-feed__num">{act.moving_time_label}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>

            {highlights.length > 0 && (
              <section className="dashboard__section">
                <h2 className="dashboard__section-title">Highlights</h2>
                <ul className="dash-highlights">
                  {highlights.map((h) => (
                    <li key={h.label} className="dash-highlights__row">
                      <span className="dash-highlights__label">{highlightLabel(h, units)}</span>
                      <span className="dash-highlights__name">{h.name}</span>
                      <span className="dash-highlights__value">{formatHighlightValue(h, units)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {data.sport_mix?.some((s) => s.count > 0) && (
              <section className="dashboard__section">
                <h2 className="dashboard__section-title">Sport mix</h2>
                <ul className="dash-mix">
                  {data.sport_mix
                    .filter((s) => s.count > 0)
                    .map((s) => (
                      <li key={s.type} className="dash-mix__row">
                        <span>{s.type}</span>
                        <span>
                          {s.count}
                          {metersOf(s) > 0 ? ` · ${formatDistance(metersOf(s), units, 1)}` : ''}
                        </span>
                      </li>
                    ))}
                </ul>
              </section>
            )}

            <p className="dashboard__asof">
              Updated {new Date(data.as_of).toLocaleString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}
              {' · '}
              {formatElevation(elevationMetersOf(summary), units)} elevation
            </p>
          </>
        )}
      </main>
    </div>
  );
}

export default Dashboard;
