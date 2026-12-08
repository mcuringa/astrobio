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

### 6. Run the app

From the project root with the virtual environment active:

```bash
invoke run-all
```

This builds both projects, starts the Node server, and opens Chromium at
<http://127.0.0.1:3000>. Port 3000 must be available. Press Ctrl+C in the
terminal to stop the server. In a new terminal, run `source .venv/bin/activate`
before using Invoke again.

<<<<<<< HEAD
=======
### Development

With the virtual environment active, run:

```bash
invoke run-dev
```

Open <http://127.0.0.1:5173>. The server restarts automatically when its source
changes, and Vite updates the client in the browser as you edit. API and
WebSocket requests are proxied to the server on port 3000. Ports 3000 and 5173
must be available. Press Ctrl+C to stop both development processes.

>>>>>>> 24f3d6334ae6518caae300c6800807d47066cdc9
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

Manage the game clock at `/admin`. It defaults to 60 minutes. Start / Reset
starts a fresh 60-minute mission; Pause freezes the countdown, and Resume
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
