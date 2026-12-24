import { useContext, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { AuthContext } from '../AuthContext';
import AppNav from './std/AppNav';
import { fetchActivity } from './dashboard/dashboardApi';
import { parseStravaLocalDateTime } from './dashboard/stravaLocalTime';
import {
  convertDistance,
  convertElevation,
  distanceUnit,
  elevationMetersOf,
  elevationUnit,
  formatClock,
  formatDistanceValue,
  formatSportSpeed,
  isPaceSport,
  isSwimSport,
  metersOf,
  sportOf,
  useUnits,
  YARDS_PER_METER,
} from '../units';

function formatWhen(iso) {
  if (!iso) return '';
  return parseStravaLocalDateTime(iso).toLocaleString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function swimDistanceUnit(units) {
  return units === 'metric' ? 'm' : 'yd';
}

function streamDistanceValue(meters, sport, units) {
  if (isSwimSport(sport)) {
    return units === 'metric' ? Number(meters) : Number(meters) * YARDS_PER_METER;
  }
  return convertDistance(meters, units);
}

function streamDistanceUnit(sport, units) {
  return isSwimSport(sport) ? swimDistanceUnit(units) : distanceUnit(units);
}

function StreamTooltip({ active, payload, label, unit, units, sport, distanceDigits }) {
  if (!active || !payload?.length) return null;
  const value = payload[0].value;
  let display = value;
  if (unit === 'pace') {
    const paceUnit = isSwimSport(sport) ? `/100${units === 'metric' ? 'm' : 'y'}` : `/${distanceUnit(units)}`;
    display = payload[0].payload.paceLabel || `${formatClock(value)} ${paceUnit}`;
  }
  else if (unit === 'hr') display = `${Math.round(value)} bpm`;
  else if (unit === 'elev') display = `${Math.round(value)} ${elevationUnit(units)}`;
  return (
    <div className="dash-tooltip">
      <div className="dash-tooltip__label">
        {Number(label).toFixed(distanceDigits)} {streamDistanceUnit(sport, units)}
      </div>
      <div className="dash-tooltip__value">{display}</div>
    </div>
  );
}

function swimUnitMeters(units) {
  return units === 'metric' ? 100 : 100 / YARDS_PER_METER;
}

function streamPaceSeconds(streams, index, sport, units) {
  const times = streams?.time_s;
  const distances = streams?.distance_m;
  if (!times || !distances || distances.length < 2) return null;
  const point = index === 0 ? 1 : index;
  const deltaM = Number(distances[point]) - Number(distances[point - 1]);
  const deltaT = Number(times[point]) - Number(times[point - 1]);
  if (deltaM <= 0 || deltaT <= 0) return null;
  if (isSwimSport(sport)) return deltaT / (deltaM / swimUnitMeters(units));
  return deltaT / convertDistance(deltaM, units);
}

export default function ActivityDetail() {
  const { activityId } = useParams();
  const auth = useContext(AuthContext);
  const units = useUnits();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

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
        const payload = await fetchActivity(activityId);
        if (!cancelled) setData(payload);
      } catch (err) {
        if (!cancelled) setError(err.message || 'Could not load activity');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [activityId, auth?.authReady, auth?.isAuthenticated]);

  const streams = data?.streams;
  const sport = sportOf(data);
  const swim = isSwimSport(sport);
  const paceUnitLabel = swim ? `/100${units === 'metric' ? 'm' : 'y'}` : `/${distanceUnit(units)}`;
  const distanceDigits = swim ? 0 : metersOf(data) > 0 && metersOf(data) < 3000 ? 2 : 1;
  const series =
    streams?.distance_m?.map((meters, i) => {
      const pace = streamPaceSeconds(streams, i, sport, units);
      return {
        distance: Number(streamDistanceValue(meters, sport, units).toFixed(swim ? 1 : 3)),
        pace,
        paceLabel: pace != null ? `${formatClock(pace)} ${paceUnitLabel}` : null,
        hr: streams.heartrate?.[i],
        elev:
          streams.altitude_m?.[i] != null
            ? convertElevation(streams.altitude_m[i], units)
            : null,
      };
    }) || [];
  if (series[0] && series[0].pace == null && series[1]?.pace != null) {
    series[0].pace = series[1].pace;
    series[0].paceLabel = series[1].paceLabel;
  }

  const waiting = !auth?.authReady || loading;
  const showPaceChart = series.length > 0 && (isPaceSport(sport) || swim);
  const speedValue = data ? formatSportSpeed(data, units) : '—';
  const speedLabel = isPaceSport(sport) || isSwimSport(sport) ? 'Pace' : 'Speed';

  return (
    <div className="dashboard-page">
      <AppNav />
      <main className="dashboard activity-detail">
        <p className="activity-detail__back">
          <Link to="/dashboard">← Dashboard</Link>
        </p>

        {waiting && (
          <div className="dashboard__state" role="status">
            Loading activity…
          </div>
        )}

        {!waiting && error && (
          <div className="dashboard__state dashboard__state--error" role="alert">
            <p>{error}</p>
            <Link to="/dashboard" className="dashboard__retry" style={{ display: 'inline-block', textDecoration: 'none' }}>
              Back to dashboard
            </Link>
          </div>
        )}

        {!waiting && !error && data && (
          <>
            <header className="dashboard__intro">
              <p className="dashboard__eyebrow">{data.type}</p>
              <h1 className="dashboard__title">{data.name}</h1>
              <p className="dashboard__lede">{formatWhen(data.start_date_local)}</p>
            </header>

            <section className="dashboard__kpis" aria-label="Activity stats">
              <div className="dashboard__kpi">
                <div className="dashboard__kpi-value">
                  {swim
                    ? Math.round(streamDistanceValue(metersOf(data), sport, units)).toLocaleString()
                    : formatDistanceValue(metersOf(data), units, 2)}
                </div>
                <div className="dashboard__kpi-label">
                  {swim ? (units === 'metric' ? 'Meters' : 'Yards') : units === 'metric' ? 'Kilometers' : 'Miles'}
                </div>
              </div>
              <div className="dashboard__kpi">
                <div className="dashboard__kpi-value">{speedValue}</div>
                <div className="dashboard__kpi-label">{speedLabel}</div>
              </div>
              <div className="dashboard__kpi">
                <div className="dashboard__kpi-value">{data.moving_time_label}</div>
                <div className="dashboard__kpi-label">Moving time</div>
              </div>
              <div className="dashboard__kpi">
                <div className="dashboard__kpi-value">
                  {elevationMetersOf(data) ? Math.round(convertElevation(elevationMetersOf(data), units)).toLocaleString() : '—'}
                </div>
                <div className="dashboard__kpi-label">Elevation {elevationUnit(units)}</div>
              </div>
            </section>

            {(data.average_heartrate || data.max_heartrate) && (
              <p className="activity-detail__meta">
                Heart rate{' '}
                {data.average_heartrate ? `avg ${Math.round(data.average_heartrate)}` : null}
                {data.average_heartrate && data.max_heartrate ? ' · ' : null}
                {data.max_heartrate ? `max ${Math.round(data.max_heartrate)}` : null}
                {data.suffer_score != null ? ` · relative effort ${data.suffer_score}` : null}
              </p>
            )}

            {showPaceChart && (
              <section className="dashboard__section">
                <h2 className="dashboard__section-title">Pace</h2>
                <div className="dash-chart" role="img" aria-label="Pace over distance">
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="var(--rs-rule)" />
                      <XAxis
                        dataKey="distance"
                        tick={{ fill: 'var(--rs-ink-3)', fontSize: 12 }}
                        axisLine={{ stroke: 'var(--rs-rule)' }}
                        tickLine={false}
                        tickFormatter={(v) => Number(v).toFixed(distanceDigits)}
                        minTickGap={28}
                      />
                      <YAxis
                        reversed
                        domain={['dataMin - 20', 'dataMax + 20']}
                        tickFormatter={formatClock}
                        tick={{ fill: 'var(--rs-ink-3)', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                        width={44}
                        tickCount={5}
                      />
                      <Tooltip content={<StreamTooltip unit="pace" units={units} sport={sport} distanceDigits={distanceDigits} />} />
                      <Line
                        type="linear"
                        dataKey="pace"
                        stroke="var(--rs-accent)"
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive
                        animationDuration={360}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </section>
            )}

            {series.length > 0 && data.average_heartrate && (
              <section className="dashboard__section">
                <h2 className="dashboard__section-title">Heart rate</h2>
                <div className="dash-chart" role="img" aria-label="Heart rate over distance">
                  <ResponsiveContainer width="100%" height={180}>
                    <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="var(--rs-rule)" />
                      <XAxis
                        dataKey="distance"
                        tick={{ fill: 'var(--rs-ink-3)', fontSize: 12 }}
                        axisLine={{ stroke: 'var(--rs-rule)' }}
                        tickLine={false}
                        tickFormatter={(v) => Number(v).toFixed(distanceDigits)}
                        minTickGap={28}
                      />
                      <YAxis
                        domain={['dataMin - 8', 'dataMax + 8']}
                        tick={{ fill: 'var(--rs-ink-3)', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                        width={36}
                      />
                      <Tooltip content={<StreamTooltip unit="hr" units={units} sport={sport} distanceDigits={distanceDigits} />} />
                      <Area
                        type="linear"
                        dataKey="hr"
                        stroke="var(--rs-chart-2)"
                        fill="var(--rs-accent-soft)"
                        strokeWidth={2}
                        isAnimationActive
                        animationDuration={360}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </section>
            )}

            {series.length > 0 && elevationMetersOf(data) > 0 && (
              <section className="dashboard__section">
                <h2 className="dashboard__section-title">Elevation</h2>
                <div className="dash-chart" role="img" aria-label="Elevation over distance">
                  <ResponsiveContainer width="100%" height={160}>
                    <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="var(--rs-rule)" />
                      <XAxis
                        dataKey="distance"
                        tick={{ fill: 'var(--rs-ink-3)', fontSize: 12 }}
                        axisLine={{ stroke: 'var(--rs-rule)' }}
                        tickLine={false}
                        tickFormatter={(v) => Number(v).toFixed(distanceDigits)}
                        minTickGap={28}
                      />
                      <YAxis
                        tick={{ fill: 'var(--rs-ink-3)', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                        width={40}
                      />
                      <Tooltip content={<StreamTooltip unit="elev" units={units} sport={sport} distanceDigits={distanceDigits} />} />
                      <Area
                        type="linear"
                        dataKey="elev"
                        stroke="var(--rs-ink-2)"
                        fill="var(--rs-rule)"
                        strokeWidth={1.5}
                        isAnimationActive
                        animationDuration={360}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </section>
            )}

            {!data.mock && (
              <p className="dashboard__asof">
                <a href={data.strava_url} target="_blank" rel="noopener noreferrer">
                  Open on Strava
                </a>
              </p>
            )}
            {data.mock && (
              <p className="dashboard__asof">Demo activity — profiles are synthesized for preview.</p>
            )}
          </>
        )}
      </main>
    </div>
  );
}
