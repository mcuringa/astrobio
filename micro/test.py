import pwmio
import time
import analogio
import board
import digitalio
import util
from adafruit_debouncer import Debouncer
from adafruit_pn532.i2c import PN532_I2C

print("[micro] running test.py")


def test_voltmeter():
    print("Testing voltmeter...")

    meter = pwmio.PWMOut(board.A1, frequency=1000)

    while True:
        for voltage in (0, 0.5, 1, 1.5, 2, 2.5, 3):
            meter.duty_cycle = int(voltage / 3.3 * 65535)
            print(voltage)
            time.sleep(2)


def test_nfc():
    print("Testing NFC tag reader...")
    reader = PN532_I2C(board.I2C(), debug=False)
    reader.SAM_configuration()

    while True:
        uid = reader.read_passive_target(timeout=1)
        if uid is not None:
            print(f"NFC tag: {uid.hex().upper()}")
        time.sleep(0.1)


def test_btn():
    print("Testing button on A0 (connect button between A0 and GND)...")
    with digitalio.DigitalInOut(board.A0) as pin:
        pin.switch_to_input(pull=digitalio.Pull.UP)
        button = Debouncer(pin, interval=0.02)
        while True:
            button.update()
            if button.fell:
                print("A0 button pressed")
            time.sleep(0.01)


def test_pot():
    # SCK has no ADC on the QT Py ESP32-S3; use SDA for the pot wiper.
    print("Testing potentiometer on SDA (outer terminals to 3V and GND)...")
    minimum = 65535
    maximum = 0
    with analogio.AnalogIn(board.SDA) as pot:
        while True:
            raw = pot.value
            minimum = min(minimum, raw)
            maximum = max(maximum, raw)
            print(f"Raw: {raw} | Min: {minimum} | Max: {maximum} | Range: {maximum - minimum}")
            time.sleep(0.25)


def test_wifi():
    import util
    print("Testing Wi-Fi...")
    util.scan_networks()
    # util.connect_wifi()
    # session = util.get_requests()
    # response = session.get("https://api.github.com")
    # print("GitHub API response:", response.status_code)


test_wifi()
