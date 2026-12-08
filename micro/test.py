"""Ramp A0 from 0 to 3 V, then hold (requires a DAC-capable A0).

Connect the voltmeter's positive lead to A0 and negative lead to GND.
Printed voltages are requested outputs, not measured feedback.
"""

import time

import analogio
import board

REFERENCE_VOLTS = 3.3
TARGET_VOLTS = 3.0
STEP_VOLTS = 0.05
STEP_SECONDS = 0.5

output = analogio.AnalogOut(board.A0)

try:
    steps = int(round(TARGET_VOLTS / STEP_VOLTS))
    for step in range(steps + 1):
        volts = min(step * STEP_VOLTS, TARGET_VOLTS)
        output.value = int(volts / REFERENCE_VOLTS * 65535)
        print("A0 output: {:.2f} V (requested)".format(volts))
        time.sleep(STEP_SECONDS)

    print("Holding A0 at {:.2f} V. Ctrl+C to stop.".format(TARGET_VOLTS))
    while True:
        time.sleep(1)
finally:
    output.value = 0
    output.deinit()
