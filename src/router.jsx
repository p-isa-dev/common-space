// A tiny client-side router (History API). Vercel rewrites every path to index.html,
// so opening /tv directly loads the app and this picks the right screen.
import { useEffect, useState } from 'react';

const clean = p => (p.replace(/\/+$/, '') || '/');

export function usePath() {
  const [path, setPath] = useState(() => clean(window.location.pathname));
  useEffect(() => {
    const on = () => setPath(clean(window.location.pathname));
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  return path;
}

export function navigate(to) {
  if (clean(to) === clean(window.location.pathname)) return;
  window.history.pushState({}, '', to);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function Link({ to, ...rest }) {
  return (
    <a
      href={to}
      onClick={e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(to);
      }}
      {...rest}
    />
  );
}
