import AppNav from './std/AppNav';

export default function LookbackLayout({ children }) {
  return (
    <div className="lookback-shell">
      <AppNav />
      {children}
    </div>
  );
}
