import {
  formatDistance,
  formatPace,
  formatSpeed,
  formatSportSpeed,
  localeDefaultUnits,
  resolveUnits,
  setUnits,
} from './units';

const RUN = {
  type: 'Run',
  distance_m: 1609.344,
  moving_time: 480,
  average_speed_mps: 1609.344 / 480,
};

const RIDE = {
  type: 'Ride',
  distance_m: 21529.4,
  moving_time: 3195,
  average_speed_mps: 6.737,
};

beforeEach(() => {
  localStorage.clear();
});

test('defaults to imperial for en-US and metric otherwise', () => {
  const original = navigator.language;
  Object.defineProperty(window.navigator, 'language', { configurable: true, value: 'en-US' });
  Object.defineProperty(window.navigator, 'languages', { configurable: true, value: ['en-US'] });
  expect(localeDefaultUnits()).toBe('imperial');

  Object.defineProperty(window.navigator, 'language', { configurable: true, value: 'fr-FR' });
  Object.defineProperty(window.navigator, 'languages', { configurable: true, value: ['fr-FR'] });
  expect(localeDefaultUnits()).toBe('metric');

  Object.defineProperty(window.navigator, 'language', { configurable: true, value: original });
});

test('stored units override the locale default', () => {
  setUnits('metric');
  expect(resolveUnits()).toBe('metric');
});

test('formats run pace and ride speed in both unit systems', () => {
  expect(formatPace(RUN.distance_m, RUN.moving_time, 'imperial')).toBe('8:00 / mi');
  expect(formatPace(RUN.distance_m, RUN.moving_time, 'metric')).toBe('4:58 / km');
  expect(formatSportSpeed(RUN, 'imperial')).toBe('8:00 / mi');
  expect(formatSportSpeed(RIDE, 'imperial')).toBe('15.1 mph');
  expect(formatSportSpeed(RIDE, 'metric')).toBe('24.3 km/h');
  expect(formatSpeed(6.737, 'imperial')).toBe('15.1 mph');
  expect(formatDistance(1609.344, 'imperial')).toBe('1.0 mi');
  expect(formatDistance(1000, 'metric')).toBe('1.0 km');
});

test('shows a dash when an activity has no distance', () => {
  expect(formatSportSpeed({ type: 'Workout', distance_m: 0, moving_time: 1800 }, 'imperial')).toBe('—');
});
