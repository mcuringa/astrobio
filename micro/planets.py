import board
import time
import digitalio
import neopixel
import config
import util
from adafruit_pn532.i2c import PN532_I2C

pixels = neopixel.NeoPixel(board.NEOPIXEL, 1)
pixels[0] = (255, 0, 0) 
i2c = board.I2C()
pn532 = PN532_I2C(i2c, debug=False)
pn532.SAM_configuration()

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
tag_seen_at = None
last_hall_active = None
NAV_WINDOW = 0.2
missing_since = None
REMOVAL_DELAY = 1.5
last_uid = None
last_nav = None
last_attempt = None
removal_pending = False
nfc_listening = False
events_url = config.addresses.API_SERVER.rstrip("/") + "/api/events"
requests = util.get_requests()

pixels[0] = (0, 255, 0)
while True:
    # Sample Hall before and after the NFC poll to keep the pairing window short.
    if hall.value:
        last_hall_active = time.monotonic()
    uid = None
    if planet_id is None or detected_nav is not None:
        # Allow a full ACK timeout, then poll the SAME outstanding request.
        # Reissuing read_passive_target after a short timeout can read the
        # previous command's result where the next ACK should be.
        if not nfc_listening:
            nfc_listening = pn532.listen_for_passive_target(timeout=1)
        if nfc_listening:
            uid = pn532.get_passive_target(timeout=0.02)
            if uid is not None:
                nfc_listening = False
    now = time.monotonic()
    if hall.value:
        last_hall_active = now
    if uid is not None:
        missing_since = None
        new_id = uid.hex().upper()
        if new_id != planet_id:
            tag_seen_at = now
            detected_nav = None
        planet_id = new_id
        removal_pending = False
    elif planet_id is not None:
        # A tag can miss an individual scan while still on the reader.
        if missing_since is None:
            missing_since = time.monotonic()
        elif time.monotonic() - missing_since >= REMOVAL_DELAY:
            print("nfc removed:", planet_id, "nav" if detected_nav else "data")
            planet_id = None
            detected_nav = None
            tag_seen_at = None
            missing_since = None
            removal_pending = True

    if planet_id is not None and detected_nav is None:
        if (last_hall_active is not None and
                tag_seen_at - NAV_WINDOW <= last_hall_active <= tag_seen_at + NAV_WINDOW):
            detected_nav = True
        elif now - tag_seen_at >= NAV_WINDOW:
            detected_nav = False
        if detected_nav is not None:
            print("nfc read:", planet_id, "nav" if detected_nav else "data")
            buzz(2 if detected_nav else 1)

    now = time.monotonic()
    changed = removal_pending or (
        planet_id is not None and detected_nav is not None and
        (planet_id != last_uid or detected_nav != last_nav)
    )
    if changed and (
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
                    raise RuntimeError("Event request failed: {}".format(response.status_code))
            last_uid = planet_id
            last_nav = detected_nav
            last_attempt = None
            removal_pending = False
        except Exception:
            # Retry without adding serial output or repeating motor feedback.
            pass

    time.sleep(0.01)
