import { useCallback, useEffect, useState } from 'react';
import { subscribe } from './store';

const read = (): string => {
  const hash = window.location.hash.replace(/^#/, '');
  return hash || '/';
};

export function navigate(path: string): void {
  if (window.location.hash.replace(/^#/, '') === path) return;
  window.location.hash = path;
}

/** Hash routing: every screen has a URL, refresh keeps you where you were. */
export function useRoute(): string {
  const [route, setRoute] = useState<string>(read);
  useEffect(() => {
    const onChange = () => {
      setRoute(read());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

/** Re-render when the local store changes. */
export function useStoreTick(): number {
  const [tick, setTick] = useState(0);
  const bump = useCallback(() => setTick(t => t + 1), []);
  useEffect(() => subscribe(bump), [bump]);
  return tick;
}
