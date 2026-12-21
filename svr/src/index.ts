import express from "express";
import cors from "cors";
import path from "node:path";
import { WebSocketServer, WebSocket } from "ws";
import { createServer } from "node:http";

import { airAnnouncement, AirSpeech, type AirLevels } from "./air.js";
import { createSpeech, speechDirectory } from "./speech.js";
import { fileURLToPath } from "node:url";
import { ShipSystems } from "./ship-status.js";
import { MissionClock } from "./clock.js";
import { planetsRouter } from "./planets.js";




const app = express();
app.use(cors());
app.use(express.json());
app.use('/api/planets', planetsRouter(fileURLToPath(new URL('../data/planets.json', import.meta.url))));

const server = createServer(app);
const wss = new WebSocketServer({ server });
const queueSpeech = createSpeech(speechDirectory, event => {
  const message = JSON.stringify(event);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(message);
  }
});
function speak(text: string) {
  void queueSpeech(text).catch(error => console.error('Unable to generate speech:', error));
}
app.use('/api/speech', express.static(speechDirectory, { index: false, fallthrough: false }));
const clientDist = path.resolve("../client/dist");


const airSpeech = new AirSpeech();
let latestAir: AirLevels | null = null;
const initialDuration = Number(process.env.MISSION_DURATION_SECONDS ?? 1800);
if (!Number.isFinite(initialDuration) || initialDuration < 0) throw new Error("Invalid MISSION_DURATION_SECONDS");
const clock = new MissionClock(process.env.CLOCK_STATE_FILE ?? fileURLToPath(new URL('../data/clock.json', import.meta.url)), Date.now, initialDuration);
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
  const reset = req.body?.reset ?? true;
  const newGame = reset || clock.snapshot().start_time === null;
  clock.start(reset);
  if (newGame) airSpeech.reset();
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
let nav = { pitch: 0, yaw: 0, roll: 0, velocity: 0, distance: 0 };
app.get('/api/nav', (_req, res) => res.json(nav));
app.post('/api/nav', (req, res) => {
  const { pitch, yaw, roll = nav.roll, velocity = nav.velocity, distance = nav.distance } = req.body ?? {};
  if (![pitch, yaw, roll, velocity, distance].every(value => typeof value === 'number' && Number.isFinite(value))) {
    res.status(400).json({ error: 'pitch and yaw are required finite numbers; optional roll, velocity, and distance must be finite numbers' });
    return;
  }
  nav = { pitch, yaw, roll, velocity, distance };
  const message = JSON.stringify({ type: 'nav', ...nav });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(message);
  }
  res.json(nav);
});

const shipSystems = new ShipSystems();
function broadcastShipSystems() {
  const systems = shipSystems.snapshot();
  const message = JSON.stringify({ type: 'ship-status', systems });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(message);
  }
  return systems;
}
app.get('/api/ship-status', (_req, res) => res.json(shipSystems.snapshot()));
// Puzzle handlers submit a partial map, e.g. { life_support: 'NOMINAL' }.
app.patch('/api/ship-status', (req, res) => {
  try {
    shipSystems.update(req.body);
    res.json(broadcastShipSystems());
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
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

  const announcement = event?.air !== undefined ? airAnnouncement(event.air) : null;
  if (event?.air !== undefined && announcement === null) {
    res.status(400).json({ error: 'air must contain oxygen, nitrogen, and argon percentages between 0 and 100' });
    return;
  }

  if (announcement !== null) latestAir = { ...event.air };
  console.log("Event:", event);

  const message = JSON.stringify(event);

  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  }

  if (announcement !== null) {
    const transition = shipSystems.applyAir(event.air);
    if (transition !== null) broadcastShipSystems();
    const speech = airSpeech.reading(event.air);
    if (speech !== null) speak(transition === null ? speech : `${speech}\n\n${transition}`);
  }
  res.json({ received: true });
});

wss.on("connection", (socket) => {
  console.log("Client connected");
  if (latestAir !== null) socket.send(JSON.stringify({ air: latestAir }));
  socket.send(JSON.stringify({ type: "ship-status", systems: shipSystems.snapshot() }));
  socket.send(JSON.stringify({ type: "nav", ...nav }));
  socket.send(JSON.stringify({ type: "time-remaining", ...clock.snapshot() }));

  socket.send(JSON.stringify({
    type: "connected",
    message: "Astrobio server ready"
  }));
});

// Generate speech and publish its text and audio URL to connected consoles.
app.post("/api/tts", async (req, res) => {
  if (typeof req.body?.text !== 'string' || req.body.text.trim() === '') {
    res.status(400).json({ error: 'text must be a nonempty string' });
    return;
  }
  try {
    await queueSpeech(req.body.text);
    res.json({ ok: true });
  } catch (error) {
    console.error('Unable to generate speech:', error);
    res.status(500).json({ error: 'Unable to generate speech audio' });
  }
});


const PORT = 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Astrobio server listening on port ${PORT}`);
  console.log(`http://127.0.0.1:${PORT}`);
});
