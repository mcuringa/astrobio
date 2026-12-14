import board
import time
import digitalio
import neopixel
import config
import util
from adafruit_pn532.i2c import PN532_I2C
from adafruit_pn532.adafruit_pn532 import BusyError
from adafruit_apds9999 import APDS9999
from adafruit_debouncer import Debouncer
from adafruit_bus_device.i2c_device import I2CDevice

print("[micro] running planets.py")
print("planet console starting...")

pixels = neopixel.NeoPixel(board.NEOPIXEL, 1)
pixels[0] = (255, 0, 0) 
i2c = board.I2C()
pn532 = PN532_I2C(i2c, debug=False)
pn532.SAM_configuration()
nfc_transport = I2CDevice(i2c, 0x24, probe=False)


def abort_nfc_read():
    # PN532 user manual §6.2.2: a host ACK aborts the outstanding command.
    # Do this before reconfiguration so an old response cannot become its ACK.
    with nfc_transport as device:
        device.write(b"\x00\x00\xff\x00\xff\x00")
    time.sleep(0.05)

sensor = APDS9999(board.STEMMA_I2C())
sensor.light_sensor_enabled = True
sensor.rgb_mode = True

hall = digitalio.DigitalInOut(board.A0)
hall.switch_to_input(pull=digitalio.Pull.UP)
hall_state = Debouncer(hall, interval=0.05)

tag_id = None
detected_nav = None
# Compare against uncovered ambient light, including in brighter rooms.
LIGHT_COVER_RATIO = 0.85
LIGHT_RELEASE_RATIO = 0.92
ambient_lux = None
PRESENCE_DEBOUNCE = 0.2
HALL_SETTLE_TIME = 0.6
HALL_DATA_SETTLE_TIME = 0.2
HALL_NAV_SETTLE_TIME = 1.0
tag_detected_at = None
hall_candidate = hall_state.value
hall_changed_at = time.monotonic()
covered = False
card_presence = Debouncer(lambda: covered, interval=PRESENCE_DEBOUNCE)
last_attempt = None
event_pending = False
nfc_listening = False
nfc_started_at = None
NFC_RESPONSE_TIMEOUT = 3.0
nfc_retry_at = 0
nfc_needs_recovery = False
last_debug_at = None
last_debug_state = None
events_url = config.addresses.API_SERVER.rstrip("/") + "/api/events"
requests = util.get_requests()

pixels[0] = (0, 255, 0)
while True:
    _, green, _, _ = sensor.rgb_ir
    lux = sensor.calculate_lux(green)
    if ambient_lux is None:
        ambient_lux = max(lux, 1)
    if covered:
        covered = lux < ambient_lux * LIGHT_RELEASE_RATIO
    else:
        covered = lux < ambient_lux * LIGHT_COVER_RATIO
    # Freeze the baseline while covered so a stationary card stays detected.
    if not covered and not card_presence.value:
        ambient_lux += (lux - ambient_lux) * 0.01
    card_presence.update()
    hall_state.update()
    hall_raw = hall.value
    now = time.monotonic()
    if hall_raw != hall_candidate:
        hall_candidate = hall_raw
        hall_changed_at = now
    debug_state = (hall_raw, hall_state.value, covered, card_presence.value)
    if last_debug_at is None or now - last_debug_at >= 5 or debug_state != last_debug_state:
        print(
            f"Hall A0: raw={hall_raw}, magnet={not hall_raw}, "
            f"mode={'nav' if hall_state.value else 'data'}; "
            f"lux={lux:.2f}, covered={covered}, present={card_presence.value}, "
            f"tag_known={tag_id is not None}, nfc_listening={nfc_listening}, pending={event_pending}"
        )
        last_debug_at = now
        last_debug_state = debug_state
    if card_presence.fell and tag_id is not None:
        print(f"card removed: {tag_id}")
        tag_id = None
        detected_nav = None
        tag_detected_at = None
        event_pending = True

    # Allow a full ACK timeout, then poll the SAME outstanding request.
    # Drain outstanding requests even while uncovered so the next ACK is clean.
    uid = None
    if now >= nfc_retry_at:
        try:
            if nfc_listening and (
                card_presence.fell or time.monotonic() - nfc_started_at >= NFC_RESPONSE_TIMEOUT
            ):
                reason = "card removed" if card_presence.fell else "response timed out"
                print(f"NFC search {reason}; aborting and restarting reader")
                nfc_needs_recovery = True
            if nfc_needs_recovery:
                abort_nfc_read()
                nfc_listening = False
                nfc_started_at = None
                pn532 = PN532_I2C(i2c, debug=False)
                pn532.SAM_configuration()
                nfc_needs_recovery = False
                print("NFC reader reinitialized")
            if card_presence.value and covered and not nfc_listening:
                nfc_listening = pn532.listen_for_passive_target(timeout=1)
                if nfc_listening:
                    nfc_started_at = time.monotonic()
                else:
                    nfc_needs_recovery = True
                    nfc_retry_at = time.monotonic() + 1
                    print("NFC listen command not acknowledged; retrying in 1 s")
            if nfc_listening:
                uid = pn532.get_passive_target(timeout=0.02)
                if uid is not None:
                    nfc_listening = False
                    nfc_started_at = None
        except OSError as error:
            # Retry the outstanding response first, rather than send a new
            # command while its response may still be waiting in the reader.
            nfc_retry_at = time.monotonic() + 0.25
            if not nfc_listening:
                nfc_needs_recovery = True
            print(f"NFC I2C error; retrying in 0.25 s: {error}")
        except BusyError:
            nfc_retry_at = time.monotonic() + 0.05
            print("NFC reader busy; retrying in 0.05 s")
        except RuntimeError as error:
            nfc_listening = False
            nfc_needs_recovery = True
            nfc_retry_at = time.monotonic() + 1
            print(f"NFC protocol error; reinitializing in 1 s: {error}")
    if card_presence.value and covered and uid is not None:
        new_id = uid.hex().upper()
        if new_id != tag_id:
            tag_id = new_id
            detected_nav = None
            tag_detected_at = time.monotonic()
            event_pending = False
    if card_presence.value and covered and tag_id is not None:
        # Active-low sensor: no magnet (high) selects navigation.
        new_nav = hall_state.value
        # Settle insertion before the first event, then allow live mode changes.
        # Losing the magnet may mean removal, so give light detection more time
        # before switching to nav. Detecting the magnet can select data sooner.
        mode_settle_time = HALL_NAV_SETTLE_TIME if new_nav else HALL_DATA_SETTLE_TIME
        hall_settled = (
            hall_candidate == new_nav
            and now - hall_changed_at >= mode_settle_time
            and now - tag_detected_at >= HALL_SETTLE_TIME
        )
        if hall_settled and new_nav != detected_nav:
            detected_nav = new_nav
            event_pending = True
            print(f"nfc read: {tag_id} {'nav' if detected_nav else 'data'}")

    now = time.monotonic()
    if event_pending and (tag_id is None or (
        detected_nav is not None and card_presence.value and covered
    )) and (
        last_attempt is None or now - last_attempt >= 2
    ):
        last_attempt = now
        if tag_id is None:
            event = {"planet_removed": {"tag_id": None}}
        else:
            event = {"new_planet": {"tag_id": tag_id, "show": "nav" if detected_nav else "data"}}
        try:
            print(f"Sending event: {event}")
            with requests.post(events_url, json=event, timeout=5) as response:
                if response.status_code < 200 or response.status_code >= 300:
                    raise RuntimeError(f"Event request failed: {response.status_code}")
            print("Event accepted by server")
            last_attempt = None
            event_pending = False
        except Exception as error:
            print(f"Event request failed; retrying: {error}")

    time.sleep(0.01)
