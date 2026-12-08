import board
import time
import digitalio
import neopixel
import config
import util
from adafruit_pn532.i2c import PN532_I2C
from adafruit_apds9999 import APDS9999
from adafruit_debouncer import Debouncer

print("planet console starting...")

pixels = neopixel.NeoPixel(board.NEOPIXEL, 1)
pixels[0] = (255, 0, 0) 
i2c = board.I2C()
pn532 = PN532_I2C(i2c, debug=False)
pn532.SAM_configuration()

sensor = APDS9999(board.STEMMA_I2C())
sensor.light_sensor_enabled = True
sensor.rgb_mode = True

hall = digitalio.DigitalInOut(board.A0)
hall.switch_to_input(pull=digitalio.Pull.UP)

motor = digitalio.DigitalInOut(board.A1)
motor.switch_to_output(value=False)


def buzz(count):
    for pulse in range(count):
        motor.value = True
        try:
            time.sleep(0.15)
        finally:
            motor.value = False
        if pulse < count - 1:
            time.sleep(0.15)


planet_id = None
detected_nav = None
LUX_THRESHOLD = 50
PRESENCE_DEBOUNCE = 0.2
covered = False
card_presence = Debouncer(lambda: covered, interval=PRESENCE_DEBOUNCE)
last_attempt = None
event_pending = False
nfc_listening = False
events_url = config.addresses.API_SERVER.rstrip("/") + "/api/events"
requests = util.get_requests()

pixels[0] = (0, 255, 0)
while True:
    _, green, _, _ = sensor.rgb_ir
    covered = sensor.calculate_lux(green) < LUX_THRESHOLD
    card_presence.update()
    if card_presence.fell and planet_id is not None:
        print(f"card removed: {planet_id}")
        planet_id = None
        detected_nav = None
        event_pending = True

    # Allow a full ACK timeout, then poll the SAME outstanding request.
    # Drain outstanding requests even while uncovered so the next ACK is clean.
    uid = None
    if card_presence.value and covered and not nfc_listening:
        nfc_listening = pn532.listen_for_passive_target(timeout=1)
    if nfc_listening:
        uid = pn532.get_passive_target(timeout=0.02)
        if uid is not None:
            nfc_listening = False
    if card_presence.value and covered and uid is not None:
        new_id = uid.hex().upper()
        if new_id != planet_id:
            planet_id = new_id
            # The Hall sensor is active-low; sample once for each new NFC ID.
            detected_nav = not hall.value
            event_pending = True
            print(f"nfc read: {planet_id} {'nav' if detected_nav else 'data'}")
            buzz(2 if detected_nav else 1)

    now = time.monotonic()
    if event_pending and (
        last_attempt is None or now - last_attempt >= 2
    ):
        last_attempt = now
        if planet_id is None:
            event = {"planet_removed": {"id": None}}
        else:
            event = {"new_planet": {"id": planet_id, "show": "nav" if detected_nav else "data"}}
        try:
            with requests.post(events_url, json=event, timeout=5) as response:
                if response.status_code < 200 or response.status_code >= 300:
                    raise RuntimeError(f"Event request failed: {response.status_code}")
            last_attempt = None
            event_pending = False
        except Exception:
            # Retry without adding serial output or repeating motor feedback.
            pass

    time.sleep(0.01)
