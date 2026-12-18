"""Read NFC UIDs for PlanetDB's tag assignment workflow (NFC + Wi-Fi only)."""
import time
import board
import config
import util
from adafruit_pn532.i2c import PN532_I2C
from adafruit_pn532.adafruit_pn532 import BusyError

print("[micro] running assign_tags.py")
reader = PN532_I2C(board.I2C(), debug=False)
reader.SAM_configuration()
requests = util.get_requests()
events_url = config.addresses.API_SERVER.rstrip("/") + "/api/events"

# Send every successful read. The client tracks last_id; removing a card does
# not reset it. Retry the same event before reading another card.
while True:
    try:
        uid = reader.read_passive_target(timeout=1)
    except (OSError, RuntimeError, BusyError) as error:
        print("NFC read failed:", error)
        time.sleep(1)
        continue
    if uid is None:
        time.sleep(0.1)
        continue
    tag_id = uid.hex().upper()
    event = {"nfc_scan": {"tag_id": tag_id}}
    while True:
        try:
            with requests.post(events_url, json=event, timeout=5) as response:
                if not 200 <= response.status_code < 300:
                    raise RuntimeError("Event request failed: %s" % response.status_code)
            print("Sent NFC tag:", tag_id)
            break
        except Exception as error:
            print("Event send failed; retrying:", error)
            time.sleep(2)
            try:
                util.connect_wifi()
            except Exception as reconnect_error:
                print("Wi-Fi reconnect failed:", reconnect_error)
    time.sleep(0.5)
