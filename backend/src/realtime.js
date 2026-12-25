import { WebSocket, WebSocketServer } from "ws";

const HEARTBEAT_MS = 30_000;
/** squadId → o kadroya bakan bağlantılar */
const viewers = new Map();

const PATH = /^\/ws\/([0-9a-f-]{36})$/;

export function attachRealtime(server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });

  server.on("upgrade", (req, socket, head) => {
    const squadId = PATH.exec(req.url)?.[1];
    if (!squadId) {
      socket.end("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, squadId));
  });

  wss.on("connection", (ws, squadId) => {
    ws.isAlive = true;
    if (!viewers.has(squadId)) viewers.set(squadId, new Set());
    viewers.get(squadId).add(ws);
    ws.on("pong", () => (ws.isAlive = true));
    ws.on("error", () => ws.terminate());
    ws.on("close", () => {
      const group = viewers.get(squadId);
      group?.delete(ws);
      if (group?.size === 0) viewers.delete(squadId);
    });
  });

  // Telefon tünele girince bağlantı "kapandı" demeden ölür; ping ile ayıkla.
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, HEARTBEAT_MS);

  return () => {
    clearInterval(heartbeat);
    for (const ws of wss.clients) ws.close(1001);
    wss.close();
  };
}

/** Yalnızca o kadroya bakanlara "değişti" der; veriyi sayfa API'den ister. */
export function announceSquad(squadId) {
  for (const ws of viewers.get(squadId) ?? []) {
    if (ws.readyState === WebSocket.OPEN) ws.send("changed");
  }
}
