print("[micro] running nav.py")

import time
import board
import digitalio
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
buttons = (y_plus, y_minus, z_plus, z_minus)
pitch = 0
yaw = 0
nav_url = config.addresses.API_SERVER.rstrip("/") + "/api/nav"
pending = True
last_attempt = None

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

    now = time.monotonic()
    if pending and (last_attempt is None or now - last_attempt >= 2):
        last_attempt = now
        try:
            requests = util.get_requests()
            with requests.post(nav_url, json={"pitch": pitch, "yaw": yaw}, timeout=5) as response:
                if response.status_code < 200 or response.status_code >= 300:
                    raise RuntimeError("Nav request failed: {}".format(response.status_code))
            pending = False
            last_attempt = None
        except Exception as error:
            print("Unable to send navigation update:", error)

    time.sleep(0.01)
