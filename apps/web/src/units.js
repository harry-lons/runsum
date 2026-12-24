import { useEffect, useState } from 'react';

const STORAGE_KEY = 'runsum-units';

export const METERS_PER_MILE = 1609.344;
export const METERS_PER_KM = 1000;
export const FEET_PER_METER = 3.28084;
export const MPH_PER_MPS = 2.2369362921;
export const KMH_PER_MPS = 3.6;
export const YARDS_PER_METER = 1.0936133;

const PACE_SPORTS = new Set(['Run', 'TrailRun', 'VirtualRun', 'Walk', 'Hike']);
const SWIM_SPORTS = new Set(['Swim']);
const SPEED_SPORTS = new Set([
  'Ride',
  'VirtualRide',
  'MountainBikeRide',
  'GravelRide',
  'EBikeRide',
  'EMountainBikeRide',
  'Velomobile',
  'Handcycle',
  'Kayaking',
  'Canoeing',
  'Rowing',
  'StandUpPaddling',
  'Surfing',
  'Windsurf',
  'Kitesurf',
  'Sail',
  'InlineSkate',
  'IceSkate',
  'AlpineSki',
  'NordicSki',
  'Snowboard',
  'Snowshoe',
]);

export function readStoredUnits() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === 'imperial' || value === 'metric') return value;
  } catch (err) {
    // ignore private-mode storage failures
  }
  return null;
}

export function localeDefaultUnits() {
  const locales = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language])) || [];
  const primary = String(locales[0] || '').toLowerCase();
  if (primary === 'en-us' || primary.startsWith('en-us-')) return 'imperial';
  if (primary === 'en-lr' || primary === 'my' || primary.startsWith('my-')) return 'imperial';
  return 'metric';
}

export function resolveUnits(stored = readStoredUnits()) {
  if (stored === 'imperial' || stored === 'metric') return stored;
  return localeDefaultUnits();
}

export function setUnits(units) {
  const next = units === 'metric' ? 'metric' : 'imperial';
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch (err) {
    // ignore private-mode storage failures
  }
  window.dispatchEvent(new CustomEvent('runsum-units', { detail: next }));
  return next;
}

export function toggleUnits() {
  return setUnits(resolveUnits() === 'imperial' ? 'metric' : 'imperial');
}

export function metersOf(row) {
  if (!row) return 0;
  if (row.distance_m != null) return Number(row.distance_m) || 0;
  if (row.distance_mi != null) return (Number(row.distance_mi) || 0) * METERS_PER_MILE;
  return 0;
}

export function elevationMetersOf(row) {
  if (!row) return 0;
  if (row.elevation_m != null) return Number(row.elevation_m) || 0;
  if (row.elevation_ft != null) return (Number(row.elevation_ft) || 0) / FEET_PER_METER;
  return 0;
}

export function speedMpsOf(activity) {
  if (!activity) return 0;
  if (activity.average_speed_mps) return Number(activity.average_speed_mps) || 0;
  const meters = metersOf(activity);
  const moving = Number(activity.moving_time) || 0;
  if (meters > 0 && moving > 0) return meters / moving;
  return 0;
}

export function sportOf(activity) {
  return activity?.type || activity?.sport_type || '';
}

export function isPaceSport(sport) {
  return PACE_SPORTS.has(sport);
}

export function isSwimSport(sport) {
  return SWIM_SPORTS.has(sport);
}

export function isSpeedSport(sport) {
  return SPEED_SPORTS.has(sport);
}

export function formatClock(totalSeconds) {
  if (totalSeconds == null || Number.isNaN(totalSeconds) || totalSeconds < 0) return '—';
  const rounded = Math.round(totalSeconds);
  const minutes = Math.floor(rounded / 60);
  const seconds = rounded % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function distanceUnit(units) {
  return units === 'metric' ? 'km' : 'mi';
}

export function elevationUnit(units) {
  return units === 'metric' ? 'm' : 'ft';
}

export function convertDistance(meters, units) {
  const value = Number(meters) || 0;
  return units === 'metric' ? value / METERS_PER_KM : value / METERS_PER_MILE;
}

export function convertElevation(meters, units) {
  const value = Number(meters) || 0;
  return units === 'metric' ? value : value * FEET_PER_METER;
}

export function formatDistance(meters, units, digits = 1) {
  if (!meters) return `0 ${distanceUnit(units)}`;
  return `${convertDistance(meters, units).toFixed(digits)} ${distanceUnit(units)}`;
}

export function formatDistanceValue(meters, units, digits = 1) {
  return convertDistance(meters, units).toFixed(digits);
}

export function formatElevation(meters, units) {
  return `${Math.round(convertElevation(meters, units)).toLocaleString()} ${elevationUnit(units)}`;
}

export function paceSeconds(meters, movingTime, units) {
  const distance = convertDistance(meters, units);
  if (!distance || !movingTime) return null;
  return movingTime / distance;
}

export function formatPace(meters, movingTime, units) {
  const seconds = paceSeconds(meters, movingTime, units);
  if (seconds == null || seconds <= 0) return '—';
  return `${formatClock(seconds)} / ${distanceUnit(units)}`;
}

export function formatSpeed(mps, units) {
  if (!mps || mps <= 0) return '—';
  if (units === 'metric') return `${(mps * KMH_PER_MPS).toFixed(1)} km/h`;
  return `${(mps * MPH_PER_MPS).toFixed(1)} mph`;
}

export function formatSwimPace(meters, movingTime, units) {
  if (!meters || !movingTime) return '—';
  const unitMeters = units === 'metric' ? 100 : 100 / YARDS_PER_METER;
  const seconds = movingTime / (meters / unitMeters);
  if (seconds <= 0) return '—';
  return `${formatClock(seconds)} / 100${units === 'metric' ? 'm' : 'y'}`;
}

export function formatSportSpeed(activity, units) {
  const sport = sportOf(activity);
  const meters = metersOf(activity);
  const moving = Number(activity?.moving_time) || 0;
  if (meters < 1) return '—';
  if (isSwimSport(sport)) return formatSwimPace(meters, moving, units);
  if (isPaceSport(sport) || (!isSpeedSport(sport) && moving > 0 && meters / Math.max(moving, 1) < 2.4)) {
    return formatPace(meters, moving, units);
  }
  return formatSpeed(speedMpsOf(activity), units);
}

export function formatHighlightValue(highlight, units) {
  if (!highlight) return '';
  if (highlight.kind === 'distance') return formatDistance(highlight.distance_m, units, 1);
  if (highlight.kind === 'pace') return formatPace(highlight.distance_m, highlight.moving_time, units);
  if (highlight.kind === 'elevation') return formatElevation(highlight.elevation_m, units);
  return highlight.value || '';
}

export function highlightLabel(highlight, units) {
  if (highlight?.kind === 'pace') {
    return units === 'metric' ? 'Fastest pace (≥5 km)' : 'Fastest pace (≥3 mi)';
  }
  return highlight?.label || '';
}

export function useUnits() {
  const [units, setUnitsState] = useState(() => resolveUnits());

  useEffect(() => {
    const sync = () => setUnitsState(resolveUnits());
    window.addEventListener('runsum-units', sync);
    return () => window.removeEventListener('runsum-units', sync);
  }, []);

  return units;
}
