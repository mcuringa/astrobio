print("[micro] running nav.py")

import time
import board
import digitalio
import analogio
from adafruit_debouncer import Debouncer
import config
import util



def button(pin):
    input_pin = digitalio.DigitalInOut(pin)
    input_pin.switch_to_input(pull=digitalio.Pull.UP)
    return Debouncer(input_pin, interval=0.01)


y_plus = button(board.A3)
y_minus = button(board.A2)
z_plus = button(board.A1)
z_minus = button(board.A0)
launch = button(board.SCK)
distance = analogio.AnalogIn(board.SDA)
buttons = (y_plus, y_minus, z_plus, z_minus, launch)
distance_percent = None
pitch = 0
yaw = 0
nav_url = config.addresses.API_SERVER.rstrip("/") + "/api/nav"
events_url = config.addresses.API_SERVER.rstrip("/") + "/api/events"
pending = True
last_attempt = None
launch_pending = False
last_launch_attempt = None

while True:
    for control in buttons:
        control.update()

    pitch_change = int(y_plus.fell) - int(y_minus.fell)
    yaw_change = int(z_plus.fell) - int(z_minus.fell)
    if pitch_change or yaw_change:
        pitch += pitch_change
        yaw += yaw_change
        pending = True
        print(f"Pitch: {pitch}, Yaw: {yaw}")

    # Distance is normalized to 0–100 until physical units are defined.
    reading = distance.value / 65535 * 100
    if distance_percent is None or abs(reading - distance_percent) >= 0.75:
        updated = round(reading)
        if updated != distance_percent:
            distance_percent = updated
            pending = True
            print(f"Distance: {distance_percent}%")
    if launch.fell:
        launch_pending = True
        print("Launch button pressed")

    now = time.monotonic()
    if launch_pending and (last_launch_attempt is None or now - last_launch_attempt >= 2):
        last_launch_attempt = now
        try:
            requests = util.get_requests()
            with requests.post(events_url, json={"engine": "launch"}, timeout=5) as response:
                if response.status_code < 200 or response.status_code >= 300:
                    raise RuntimeError("Launch request failed: {}".format(response.status_code))
            launch_pending = False
            last_launch_attempt = None
            print("Launch event accepted")
        except Exception as error:
            print("Unable to send launch event:", error)

    if pending and (last_attempt is None or now - last_attempt >= 2):
        last_attempt = now
        try:
            requests = util.get_requests()
            with requests.post(nav_url, json={"pitch": pitch, "yaw": yaw, "distance": distance_percent}, timeout=5) as response:
                if response.status_code < 200 or response.status_code >= 300:
                    raise RuntimeError("Nav request failed: {}".format(response.status_code))
            pending = False
            last_attempt = None
        except Exception as error:
            print("Unable to send navigation update:", error)

    time.sleep(0.01)
