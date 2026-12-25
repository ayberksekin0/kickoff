import { useEffect, useRef } from "react";

/** Sayfa açıkken kadro başka bir yerden değişirse onChange'i çağırır. */
export function useSquadChanges(squadId, onChange) {
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });

  useEffect(() => {
    if (!squadId) return;
    let socket;
    let timer;
    let retry = 0;
    let closed = false;

    const connect = () => {
      const protocol = location.protocol === "https:" ? "wss" : "ws";
      socket = new WebSocket(`${protocol}://${location.host}/ws/${squadId}`);
      socket.onopen = () => {
        if (retry > 0) latest.current(); // koptuğumuz sırada kaçan değişiklikler
        retry = 0;
      };
      socket.onmessage = () => latest.current();
      socket.onclose = () => {
        if (!closed) timer = setTimeout(connect, Math.min(1000 * 2 ** retry++, 30_000));
      };
    };
    connect();

    return () => {
      closed = true;
      clearTimeout(timer);
      socket.close();
    };
  }, [squadId]);
}
