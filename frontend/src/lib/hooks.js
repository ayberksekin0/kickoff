import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api.js";

/** API'den okur. Yenilerken eski veri ekranda kalır. path null ise istek atmaz. */
export function useLoad(path, initial = null) {
  const [data, setState] = useState(initial);
  const [error, setError] = useState(null);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    if (!path) return;
    const request = ++latest.current;
    try {
      const next = await api(path);
      // Bu arada daha yeni bir istek ya da değişiklik olduysa eski yanıt onu ezmesin.
      if (request !== latest.current) return;
      setState(next);
      setError(null);
    } catch (caught) {
      if (request === latest.current) setError(caught);
    }
  }, [path]);

  useEffect(() => {
    reload();
  }, [reload]);

  const setData = useCallback((next) => {
    latest.current++;
    setState(next);
  }, []);

  return { data, error, reload, setData };
}

export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Kickoff` : "Kickoff";
  }, [title]);
}
