import http from 'node:http';
import { WebSocketServer } from 'ws';

/* Sala en directo: reparte lo que envía cada móvil a quienes están en el mismo mundo. No guarda nada ni pide cuentas. */
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/plain' }); r.end('sala'); });
const wss = new WebSocketServer({ server, maxPayload: 400000 }), rooms = new Map(), ID = Math.random().toString(36).slice(2, 9), NAME = /^[a-z0-9][a-z0-9_.-]{0,47}$/;
const each = (r, me, s) => { for (const o of rooms.get(r) || []) if (o !== me && o.readyState === 1 && o.bufferedAmount < 3e6) o.send(s); };
const leave = (ws, r) => { ws.in.delete(r); const R = rooms.get(r); if (!R) return; R.delete(ws); if (!R.size) rooms.delete(r); };
wss.on('connection', (ws) => {
  ws.in = new Set(); ws.n = 0; ws.t = Date.now(); ws.peer = ''; ws.send(JSON.stringify({ t: 'hi', id: ID }));
  ws.on('message', (d) => {
    const now = Date.now(); if (now - ws.t > 1000) { ws.t = now; ws.n = 0; } if (++ws.n > 200) return; const s = d.toString(); let m; try { m = JSON.parse(s); } catch { return; }
    if (m.t === 'ping') { ws.send('{"t":"pong"}'); return; } if (typeof m.r !== 'string' || !NAME.test(m.r)) return;
    if (m.t === 'hello' && !ws.in.has(m.r)) { let R = rooms.get(m.r); if ((R?.size || 0) >= 40 || ws.in.size >= 10) return; if (!R) rooms.set(m.r, (R = new Set())); R.add(ws); ws.in.add(m.r); ws.peer = String(m.peer || '').slice(0, 40); }
    if (!ws.in.has(m.r)) return; each(m.r, ws, s); if (m.t === 'bye') leave(ws, m.r);
  });
  ws.on('error', () => {}); ws.on('close', () => { for (const r of [...ws.in]) { each(r, ws, JSON.stringify({ r, t: 'gone', peer: ws.peer })); leave(ws, r); } });
});
export default server;
