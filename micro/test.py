import time
import board
from adafruit_apds9999 import APDS9999


print("APDS9999 color, proximity, and light sensor test")
sensor = APDS9999(board.STEMMA_I2C())
sensor.light_sensor_enabled = True
sensor.proximity_sensor_enabled = True
sensor.rgb_mode = True

while True:
    time.sleep(0.5)
    red, green, blue, _ = sensor.rgb_ir
    print(
        f"RGB: ({red}, {green}, {blue})  "
        f"Proximity: {sensor.proximity}  Lux: {sensor.calculate_lux(green):.2f}"
    )
