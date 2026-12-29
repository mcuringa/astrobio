# astrobio

## Quickstart

Linux setup (Ubuntu/Debian commands below). Use Python 3.12 or newer and
run the project in a graphical desktop session so Chromium can open.

### 1. Install system tools and clone the project

```bash
sudo apt update
sudo apt install git curl ca-certificates tio

git clone https://github.com/mcuringa/astrobio.git
cd astrobio
```

Install Chromium for `invoke run-all`. On Ubuntu:

```bash
sudo snap install chromium
```

On Debian, use `sudo apt install chromium`. Keep running the remaining commands
from the project root.

### 2. Install Node.js and npm

Follow the [official Node.js Linux installation instructions](https://nodejs.org/en/download)
to install nvm, then install the current LTS release (npm is included):

```bash
nvm install --lts
nvm use --lts
node --version
npm --version
```

### 3. Create the Python environment with uv

Install [uv](https://docs.astral.sh/uv/getting-started/installation/):

On Ubuntu, install the [uv snap](https://snapcraft.io/astral-uv):

```bash
sudo snap install astral-uv --classic
```

For other distributions, use the uv installation instructions linked above.
Create `.venv` with Python 3.14 and install the host dependencies. The Node
server also uses `.venv/bin/python` to run Piper:

```bash
uv python install 3.14
uv venv --python 3.14 .venv
source .venv/bin/activate
uv pip install -r requirements.txt
```

### 4. Install and update npm libraries

Install and update dependencies for both the React client and Node server:

```bash
invoke install-node
```

This runs `npm install` and `npm update` in both projects, updating libraries
within the version ranges in each `package.json`.

Updates can change the lockfiles; review and commit those changes when keeping
the updated versions.

### 5. Download the voice

```bash
invoke get-voices
```

This creates `svr/voices` if needed and downloads the `en_GB-alba-medium` model
and its configuration. Internet access is required for the download.

### 6. Generate the planet catalogue

Run `invoke planets` on first setup and after editing `svr/data/planets.csv`.
It builds the local `svr/data/planets.json` in CSV order. Keep each
`planet_id` stable so saved NFC assignments stay with the right planet.
A CSV `tag_id` of `0` keeps a previously scanned UID or leaves the planet
unassigned if it has none.

Open `/nav?planet_id=7` to preview Paleaptum-2 without a card. The Nav screen
shows `distance_ly` in light years and `transit_sec` in seconds. The CSV uses
an average speed of 0.05 LY/s, so 1.8 LY takes 36 seconds.

### 7. Run the app

From the project root with the virtual environment active:

```bash
invoke run-all
```

This builds both projects, starts the Node server, and opens Chromium at
<http://127.0.0.1:3000>. Port 3000 must be available. Press Ctrl+C in the
terminal to stop the server. In a new terminal, run `source .venv/bin/activate`
before using Invoke again.

### Optional: CircuitPython hardware

For the microcontroller, install CircuitPython on the board and connect it so
its `CIRCUITPY` drive is mounted. Review `config.toml`.

Install the board libraries:

```bash
invoke circup
```

`invoke circup` installs the board libraries from `micro/requirements.txt`.

To push a program to the board, run:

```bash
# Copy nfc.py as code.py so it runs when the board starts.
invoke push --code nfc.py
```

Use `tio` to connect to the board's serial console. Our boards do not auto-reload,
so after pushing code, press Ctrl+C to enter the REPL, then Ctrl+D to restart
the program (see the [CircuitPython REPL guide](https://learn.adafruit.com/welcome-to-circuitpython/the-repl)).

Connect to the board with:

```bash
tio /dev/ttyACM0
```

Replace `/dev/ttyACM0` with your board's serial device if needed; use
`ls /dev/ttyACM* /dev/ttyUSB*` to look for connected devices. The board should
also appear as a mounted drive named `CIRCUITPY`.

### Mission clock

Manage the game clock at `/admin`. It defaults to 30 minutes (configure new missions with the server environment
variable `MISSION_DURATION_SECONDS`). Start / Reset starts a fresh mission using
the configured duration; Pause freezes the countdown, and Resume
continues it. Set time remaining accepts `mm:ss` (minutes may exceed 99),
keeps the current running/paused state, and does not change the reset duration.
The clock stops displaying time at zero.

The server persists its state in `svr/data/clock.json` (override with
`CLOCK_STATE_FILE`). Running clocks continue counting during server downtime;
paused clocks remain paused. API responses include `start_time` (Unix
milliseconds), `duration_seconds`, `paused_at`, `time_remaining` (seconds),
`running`, and `server_time` (Unix milliseconds).

- `GET /api/clock`: read the clock.
- `POST /api/clock/start` with `{}`: start/reset; with `{"reset":false}`: resume.
- `POST /api/clock/pause`: pause.
- `PUT /api/clock` with `{"time_remaining":150}` or
  `{"start_time":1796068800000}`: set remaining seconds or the start timestamp.
  Setting a start timestamp starts the clock; provide exactly one field.

WebSocket clients receive a `time-remaining` event with these fields on
connection, after clock changes, and every 60 seconds, including while paused.
Clients can interpolate between events using `time_remaining` and `server_time`,
or calculate from `start_time`, `duration_seconds`, and `paused_at`.

Run clock tests with `cd svr && npm test`.

### Ship status

The admin console displays live pitch, yaw, roll, and velocity, initially zero.
`GET /api/nav` returns the current status. `POST /api/nav` accepts
`{"pitch":1,"yaw":-1}` with optional numeric `roll` and `velocity` fields
(omitted fields keep their current values). Each accepted update broadcasts a
WebSocket event: `{"type":"nav","pitch":1,"yaw":-1,"roll":0,"velocity":0}`.
New connections receive the latest status; restarting the server resets it to zero.

`micro/nav.py` uses active-low, debounced buttons: A3/A2 increase/decrease pitch,
and A1/A0 increase/decrease yaw, one degree per press. It posts the initial zero
attitude and subsequent changes to `config.addresses.API_SERVER`, retrying failed
updates every two seconds. Roll and velocity remain zero until set through the API.


### Operational display

Open `/ship-status` for the passive full-screen operational display. It shares
socket state and the mission clock with the admin console. The clock is ready
at 30:00 for a new mission; start it from `/admin`. Existing saved clock state is restored until Start / Reset begins a new mission
using `MISSION_DURATION_SECONDS`.

`GET /api/ship-status` returns the current system map. Puzzle handlers update
individual systems with `PATCH /api/ship-status`, for example:

```json
{"life_support":"NOMINAL","oxygen_level":"NOMINAL"}
```

System IDs are `communications`, `autopilot`, `computer_systems`, `life_support`, `oxygen_level`,
`navigation`, and `propulsion`. Valid statuses are `DAMAGED`, `DEGRADED`, `LOW`,
`MANUAL`, `STANDBY`, `NOMINAL`, and `ONLINE`. Communications and Autopilot always remain
`DAMAGED`; requests attempting to change them are rejected atomically.
Accepted changes broadcast `{"type":"ship-status","systems":{...}}` over the
existing socket. New connections receive the full current map. System states
are retained in server memory and return to their initial values on restart.
The display keeps Propulsion last unless Life Support is online, in which case
Life Support moves to the bottom. Planet selections open the planet data or
navigation screen; removing the planet fades back to Ship Status.


Air events (`{"air":{"oxygen":21,"nitrogen":78,"argon":1}}`) automatically
set degraded Life Support to `ONLINE` when oxygen is 20–22%, nitrogen is 77–79%,
and argon is 1–2%, inclusive. An online system returns to `DEGRADED` when any gas
leaves that range, restoring its original row position. The first air reading of a game is silent. The first changed reading, or a
change after more than one minute without a change, announces the full gas
script. Changes within one minute announce only the changed gases. Identical
readings stay silent and do not reset the timer. Start / Reset clears this speech
history; Pause / Resume preserves it. Spoken transitions append “Life support optimal” or “Life support
degraded” after the levels. Repeated updates within the same state do not repeat
the transition phrase.


### Main console speech

On the main console laptop or tablet, open `/speech` (or the screen selector)
and enable **Main console — play speech on this device**. The setting lasts for
that browser tab's session. Open a mission screen such as `/ship-status`;
incoming speech appears as a full-screen transmission with the text and animated
bars while audio plays. Announcements queue in order. The underlying screen stays
mounted and becomes visible again when the queue finishes. Admin, PlanetDB, and
Engine remain dedicated displays and do not play speech.

If autoplay is blocked, tap **Enable audio** on the transmission. Audio errors
offer **Retry audio** or **Skip transmission**. Disabling console speech or moving
to a dedicated display stops playback and clears the queue. Enable it only in the
main console tab to avoid hearing announcements from multiple devices.

Piper and the voice model remain on the server; speech no longer plays through
the server's speakers. Admin's **Speak Text** sends `POST /api/tts` with
`{"text":"Life support online."}`. After generating a WAV, the server sends:

```json
{"type":"speech","id":"<uuid>","text":"Life support online.","audio_url":"/api/speech/<uuid>.wav"}
```

The browser downloads audio from the same server. Air announcements use the same
flow. WAVs are stored in `svr/data/speech/`; files older than one hour are removed
when generating the next announcement. Reconnecting does not replay old speech.

### Engine audio display

Open `/engine` to loop rumble until `{"engine":"launch"}` is received via
`/api/events`. Launch stops rumble and plays the launch clip once. On natural
completion, all audio stops and the view posts `{"engine":"landed"}` to
`/api/events`. Duplicate launch events are ignored after launch begins.

Audio lives in `client/src/assets/audio/`: `rumble.mp3` (or `rumble.wav`) and
`thruster.mp3` (or `launch.mp3` / `launch.wav`). The view also accepts
`{"type":"engine","action":"launch"}` via the existing socket. It listens
only while open, without replaying historical events. Leaving the view stops
playback without emitting landed. If browser autoplay is blocked, use the
Enable audio button.


Navigation adds a debounced **launch** button between SCK and GND, posting
`{"engine":"launch"}` to `/api/events`. Failed sends retry every two seconds.
The **distance** potentiometer uses SDA for its wiper, with outer terminals on
3V and GND. Its reading is normalized to 0–100% with 0.75-point hysteresis,
included as `distance` in `/api/nav` updates, and displayed in Admin telemetry.

### Assign NFC cards to planets

Open `/planet-data` to browse and assign cards directly. It starts at the first
entry in `svr/data/planets.json`; **Previous** and **Next** wrap through the list.
Normal planet-reader events open `/planet-data?tag_id=<uid>` instead, which
shows the matching planet read-only. An unknown UID shows an unavailable-data
message rather than defaulting to the first planet.
The name, image, and measurements are read-only. A red page border and a
**No NFC tag** label identify an unassigned planet. Scanning its card saves the
UID and advances only after the server confirms the save. For an already tagged
planet, a scan enables **Assign new ID** for explicit replacement. Navigating
discards a pending scan. Duplicate tags are rejected, repeated reads of a held
card are ignored, and failed saves stay on the current planet with **Retry save**.

Run the app and open `/planet-db`. Connect only the PN532 reader to the QT Py's
3V, GND, SDA and SCL edge pins, with the reader set to I²C. Deploy the dedicated
scanner using the existing Wi-Fi and API server settings in `config.toml`:

```bash
invoke push --code assign_tags.py
```

Restart the board, then click **Start assigning** in PlanetDB. Planets appear
in ascending `planet_id` order, skipping existing assignments by default. Select
**Include planets that already have tags** to work through all cards again.
Read the displayed name, find that card, and scan it. The client saves its UID
through `PATCH /api/planets/:planet_id`; the server atomically updates
`svr/data/planets.json`. The next planet appears only after a successful save.

A held or repeatedly scanned UID is ignored until a different UID arrives.
The client rejects tags owned by another planet. Use **Previous** to correct an
assignment, **Skip** to leave one unchanged, or **Retry save** after a server
failure. Scans received during a save or while a failed save awaits retry are
ignored. Reloading and starting again resumes with the remaining unassigned
planets. Assignment is intended for one open browser workflow at a time.

The scanner posts `{"nfc_scan":{"tag_id":"0417B72B092289"}}` to `/api/events`;
the existing WebSocket relay delivers it to the client without changing the
normal planet-selection events. This reads tag UIDs; it does not write to cards.

Run the assignment workflow tests with `cd client && npm run test:tags`.
