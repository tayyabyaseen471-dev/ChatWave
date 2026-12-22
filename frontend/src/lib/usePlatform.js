import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { friendly } from './errors.js';

/** Small data hook for platform pages: { data, loading, error, reload }. */
export function usePlatform(path, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try { setState({ data: await api(path), loading: false, error: '' }); }
    catch (err) { setState({ data: null, loading: false, error: friendly(err) }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}
