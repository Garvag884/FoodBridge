import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';

/** Loads `path`, re-polls every 15 s, and exposes `reload` plus a `version` for dependants. */
export function useData(path, key) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let live = true;
    api(path)
      .then((d) => { if (live) { setItems(d[key]); setError(''); } })
      .catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [path, key, version]);

  useEffect(() => {
    const timer = setInterval(reload, 15000);
    return () => clearInterval(timer);
  }, [reload]);

  return { items, error, reload, version };
}
