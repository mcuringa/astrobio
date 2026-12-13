import pwmio
import time
import analogio
import board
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


test_nfc()
