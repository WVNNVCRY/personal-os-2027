import { useCallback, useEffect, useRef, useState } from 'react';
import { refreshRates } from './rates-service.js';
import { rateMode } from './rates.js';
import { generationOf } from './store.js';
export default function useRates(state, onChange) {
  const [loading, setLoading] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [error, setError] = useState('');
  const mounted = useRef(true);
  const source = useRef(state);
  useEffect(() => {
    source.current = state;
  }, [state]);
  const ready = !!state;
  const mode = state ? rateMode(state) : 'auto';
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const requestId = useRef(0);
  const refresh = useCallback(
    async (force = false) => {
      const id = ++requestId.current;
      const origin = source.current;
      if (!origin) return;
      const relevant = () =>
        mounted.current &&
        id === requestId.current &&
        generationOf(source.current) === generationOf(origin);
      setLoading(true);
      setError('');
      try {
        const result = await refreshRates({ force, source: origin });
        if (relevant() && result.state) onChange(result.state);
      } catch (error) {
        if (relevant()) setError(error.message);
      } finally {
        if (mounted.current && id === requestId.current) setLoading(false);
      }
    },
    [onChange],
  );
  useEffect(() => {
    const connected = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine && ready && mode === 'auto') refresh();
    };
    const visible = () => {
      if (!document.hidden && ready && mode === 'auto') refresh();
    };
    window.addEventListener('online', connected);
    window.addEventListener('offline', connected);
    document.addEventListener('visibilitychange', visible);
    if (ready && mode === 'auto') refresh();
    const timer = setInterval(visible, 60_000);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', connected);
      window.removeEventListener('offline', connected);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [ready, mode, refresh]);
  return { loading, online, error, refresh };
}
