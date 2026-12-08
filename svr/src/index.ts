import express from "express";
import cors from "cors";
import path from "node:path";
import { WebSocketServer, WebSocket } from "ws";
import { createServer } from "node:http";

import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { MissionClock } from "./clock.js";
import { planetsRouter } from "./planets.js";




const app = express();
app.use(cors());
app.use(express.json());
app.use('/api/planets', planetsRouter(fileURLToPath(new URL('../data/planets.json', import.meta.url))));

const server = createServer(app);
const wss = new WebSocketServer({ server });
const clientDist = path.resolve("../client/dist");


const clock = new MissionClock(process.env.CLOCK_STATE_FILE ?? fileURLToPath(new URL('../data/clock.json', import.meta.url)));
function broadcastClock() {
  const state = clock.snapshot();
  const message = JSON.stringify({ type: 'time-remaining', ...state });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(message);
  }
  return state;
}
setInterval(broadcastClock, 60_000).unref();

app.get('/api/clock', (_req, res) => res.json(clock.snapshot()));
app.post('/api/clock/start', (req, res) => {
  if (req.body?.reset !== undefined && typeof req.body.reset !== 'boolean') {
    res.status(400).json({ error: 'reset must be a boolean' });
    return;
  }
  clock.start(req.body?.reset ?? true);
  res.json(broadcastClock());
});
app.post('/api/clock/pause', (_req, res) => {
  clock.pause();
  res.json(broadcastClock());
});
app.put('/api/clock', (req, res) => {
  const { start_time, time_remaining } = req.body ?? {};
  if ((start_time === undefined) === (time_remaining === undefined) ||
      (start_time !== undefined && (!Number.isFinite(start_time) || Math.abs(start_time) > 8.64e15)) ||
      (time_remaining !== undefined && (!Number.isFinite(time_remaining) || time_remaining < 0 || time_remaining > 8.64e12))) {
    res.status(400).json({ error: 'Provide exactly one finite start_time (Unix milliseconds) or nonnegative time_remaining (seconds)' });
    return;
  }
  clock.set({ start_time, time_remaining });
  res.json(broadcastClock());
});

// Retain ship status for browsers that connect or reconnect later.
let nav = { pitch: 0, yaw: 0, roll: 0, velocity: 0 };
app.get('/api/nav', (_req, res) => res.json(nav));
app.post('/api/nav', (req, res) => {
  const { pitch, yaw, roll = nav.roll, velocity = nav.velocity } = req.body ?? {};
  if (![pitch, yaw, roll, velocity].every(value => typeof value === 'number' && Number.isFinite(value))) {
    res.status(400).json({ error: 'pitch and yaw are required finite numbers; optional roll and velocity must be finite numbers' });
    return;
  }
  nav = { pitch, yaw, roll, velocity };
  const message = JSON.stringify({ type: 'nav', ...nav });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(message);
  }
  res.json(nav);
});

// REST health check
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/planet", (req, res) => {
  const planetId = req.query.planet_id;

  if (typeof planetId !== "string" || planetId.trim() === "") {
    res.status(400).json({ error: "planet_id must be a non-empty string" });
    return;
  }

  console.log("planet_id:", planetId);
  res.json({ received: true, planet_id: planetId });
});

app.use(express.static(clientDist));

// react client
app.get("/{*path}", (_req, res) => {
  res.sendFile(path.join(clientDist, "index.html"));
});

// Broadcast hardware events to connected browsers
app.post("/api/events", (req, res) => {
  const event = req.body;

  console.log("Event:", event);

  const message = JSON.stringify(event);

  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  }

  res.json({ received: true });
});

wss.on("connection", (socket) => {
  console.log("Client connected");
  socket.send(JSON.stringify({ type: "nav", ...nav }));
  socket.send(JSON.stringify({ type: "time-remaining", ...clock.snapshot() }));

  socket.send(JSON.stringify({
    type: "connected",
    message: "Astrobio server ready"
  }));
});

// plays a test-to-speech message on the server through default audio
app.post("/api/tts", (req, res) => {
  const piper = spawn("../.venv/bin/python", [
    "-m", "piper",
    "-m", "voices/en_GB-alba-medium.onnx",
    "--", req.body.text
  ], { stdio: "inherit" });

  piper.on("error", console.error);
  res.json({ ok: true });
});


const PORT = 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Astrobio server listening on port ${PORT}`);
  console.log(`http://127.0.0.1:${PORT}`);
});
