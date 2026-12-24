import { NavLink, useLocation } from 'react-router-dom';
import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../../AuthContext';
import { resolveTheme, toggleTheme } from '../../theme';
import { resolveUnits, toggleUnits } from '../../units';

export default function AppNav() {
  const auth = useContext(AuthContext);
  const location = useLocation();
  const onDashboard =
    location.pathname === '/dashboard' || location.pathname.startsWith('/activity/');
  const [theme, setThemeState] = useState(() => resolveTheme());
  const [units, setUnitsState] = useState(() => resolveUnits());

  useEffect(() => {
    const syncTheme = () => setThemeState(resolveTheme());
    const syncUnits = () => setUnitsState(resolveUnits());
    window.addEventListener('runsum-theme', syncTheme);
    window.addEventListener('runsum-units', syncUnits);
    const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    media?.addEventListener?.('change', syncTheme);
    return () => {
      window.removeEventListener('runsum-theme', syncTheme);
      window.removeEventListener('runsum-units', syncUnits);
      media?.removeEventListener?.('change', syncTheme);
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
            <>
              <button
                type="button"
                className="app-nav__theme"
                onClick={() => setUnitsState(toggleUnits())}
                aria-pressed={units === 'metric'}
                aria-label={units === 'metric' ? 'Switch to imperial units' : 'Switch to metric units'}
              >
                {units === 'metric' ? 'km' : 'mi'}
              </button>
              <button
                type="button"
                className="app-nav__theme"
                onClick={() => setThemeState(toggleTheme())}
                aria-pressed={theme === 'dark'}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {theme === 'dark' ? 'Light' : 'Dark'}
              </button>
            </>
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
