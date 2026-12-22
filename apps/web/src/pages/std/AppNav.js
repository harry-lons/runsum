import { NavLink, useLocation } from 'react-router-dom';
import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../../AuthContext';
import { resolveTheme, toggleTheme } from '../../theme';

/**
 * Authenticated top bar: brand + Dashboard | Lookback + logout.
 * Lookback content below keeps its own navy styling; this bar is the shared shell.
 */
export default function AppNav() {
  const auth = useContext(AuthContext);
  const location = useLocation();
  const onDashboard =
    location.pathname === '/dashboard' || location.pathname.startsWith('/activity/');
  const [theme, setThemeState] = useState(() => resolveTheme());

  useEffect(() => {
    const sync = () => setThemeState(resolveTheme());
    window.addEventListener('runsum-theme', sync);
    const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    media?.addEventListener?.('change', sync);
    return () => {
      window.removeEventListener('runsum-theme', sync);
      media?.removeEventListener?.('change', sync);
    };
  }, []);

  return (
    <header className="app-nav">
      <div className="app-nav__inner">
        <NavLink to="/dashboard" className="app-nav__brand">
          RunSum
        </NavLink>

        <nav className="app-nav__tabs" aria-label="Primary">
          <NavLink
            to="/dashboard"
            className={({ isActive }) => {
              const onDash =
                isActive || window.location.pathname.startsWith('/activity/');
              return `app-nav__tab${onDash ? ' is-active' : ''}`;
            }}
          >
            Dashboard
          </NavLink>
          <NavLink
            to="/landing"
            className={({ isActive }) => {
              const onLookback =
                isActive ||
                window.location.pathname === '/results' ||
                window.location.pathname === '/landing';
              return `app-nav__tab${onLookback ? ' is-active' : ''}`;
            }}
          >
            Lookback
          </NavLink>
        </nav>

        <div className="app-nav__end">
          {auth?.firstName ? (
            <span className="app-nav__name">{auth.firstName}</span>
          ) : null}
          {onDashboard ? (
            <button
              type="button"
              className="app-nav__theme"
              onClick={() => setThemeState(toggleTheme())}
              aria-pressed={theme === 'dark'}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
          ) : null}
          <button
            type="button"
            className="app-nav__logout"
            onClick={() => auth?.logout?.()}
          >
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
