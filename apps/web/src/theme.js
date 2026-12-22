const STORAGE_KEY = 'runsum-theme';

export function systemPrefersDark() {
  return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
}

export function readStoredTheme() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === 'light' || value === 'dark') return value;
  } catch (err) {
    // ignore private-mode storage failures
  }
  return null;
}

export function resolveTheme(stored = readStoredTheme()) {
  if (stored === 'light' || stored === 'dark') return stored;
  return systemPrefersDark() ? 'dark' : 'light';
}

export function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  document.documentElement.style.colorScheme = next;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', next === 'dark' ? '#000000' : '#eef0ec');
  return next;
}

export function setTheme(theme) {
  const next = applyTheme(theme);
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch (err) {
    // ignore private-mode storage failures
  }
  window.dispatchEvent(new CustomEvent('runsum-theme', { detail: next }));
  return next;
}

export function toggleTheme() {
  return setTheme(resolveTheme() === 'dark' ? 'light' : 'dark');
}

export function initTheme() {
  const theme = applyTheme(resolveTheme());
  const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  media?.addEventListener?.('change', () => {
    if (!readStoredTheme()) applyTheme(resolveTheme());
  });
  return theme;
}
