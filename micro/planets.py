import board
import time
import digitalio
import neopixel
import config
import util
from adafruit_pn532.i2c import PN532_I2C

# get requests from util to send API calls
requests = util.get_requests()

print("starting nfc reader")
pixels = neopixel.NeoPixel(board.NEOPIXEL, 1)
pixels[0] = (255, 0, 0) 
i2c = board.I2C()
pn532 = PN532_I2C(i2c, debug=False)
pn532.SAM_configuration()

hall = digitalio.DigitalInOut(board.A0)
hall.switch_to_input(pull=digitalio.Pull.UP)

planet_id = None
last_uid = None
last_nav = None
last_attempt = None
removal_pending = False
events_url = config.addresses.API_SERVER.rstrip("/") + "/api/events"

pixels[0] = (0, 255, 0)
while True:
    uid = pn532.read_passive_target(timeout=0.5)
    nav = hall.value
    if uid is not None:
        planet_id = uid.hex().upper()
        removal_pending = False
    elif planet_id is not None:
        planet_id = None
        removal_pending = True

    now = time.monotonic()
    changed = removal_pending or (
        planet_id is not None and (planet_id != last_uid or nav != last_nav)
    )
    if changed and (
        last_attempt is None or now - last_attempt >= 2
    ):
        last_attempt = now
        if planet_id is None:
            event = {"planet_removed": {"id": None}}
        else:
            event = {"new_planet": {"id": planet_id, "show": "nav" if nav else "data"}}
        try:
            requests = util.get_requests()
            with requests.post(events_url, json=event, timeout=5) as response:
                if response.status_code < 200 or response.status_code >= 300:
                    raise RuntimeError("Event request failed: {}".format(response.status_code))
            print("Sent:", event)
            last_uid = planet_id
            last_nav = nav
            last_attempt = None
            removal_pending = False
        except Exception as error:
            print("Unable to send planet event:", error)

    time.sleep(0.1)
