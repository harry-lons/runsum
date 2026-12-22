import { applyTheme, resolveTheme, setTheme, toggleTheme } from './theme';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  window.matchMedia = jest.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
});

test('defaults to light when the system is light and nothing is stored', () => {
  expect(resolveTheme()).toBe('light');
});

test('follows a stored preference over the system', () => {
  localStorage.setItem('runsum-theme', 'dark');
  expect(resolveTheme()).toBe('dark');
});

test('toggle persists the opposite theme', () => {
  applyTheme('light');
  expect(toggleTheme()).toBe('dark');
  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(localStorage.getItem('runsum-theme')).toBe('dark');
  setTheme('light');
  expect(document.documentElement.dataset.theme).toBe('light');
});
