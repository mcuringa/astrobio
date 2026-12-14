import time
import board
import analogio
import pwmio

print("[micro] running air.py")

POT_PIN = board.A0
METER_PIN = board.A3
MIN_ADC = 0
# Calibrated maximum potentiometer reading.
MAX_ADC = 62000
PWM_FREQUENCY = 1000
REFERENCE_VOLTS = 3.3
FULL_SCALE_VOLTS = 3.0


def pot_to_100(raw):
    """Map a linear potentiometer reading to an integer from 0 to 100."""
    fraction = (raw - MIN_ADC) / (MAX_ADC - MIN_ADC)
    return round(max(0.0, min(1.0, fraction)) * 100)


def gauge_to_duty(gauge):
    """Map 0–100 to the PWM duty cycle for an average of 0–3 V."""
    fraction = max(0.0, min(100.0, gauge)) / 100
    return int(fraction * FULL_SCALE_VOLTS / REFERENCE_VOLTS * 65535)


print("Air gauge test: A0 pot -> A3 meter (0–100%, 0–3 V)")
pot = analogio.AnalogIn(POT_PIN)
meter = pwmio.PWMOut(METER_PIN, frequency=PWM_FREQUENCY, duty_cycle=0)

try:
    while True:
        raw = pot.value
        gauge = pot_to_100(raw)
        meter.duty_cycle = gauge_to_duty(gauge)
        # Calculated PWM average, not a measured output voltage.
        volts_out = meter.duty_cycle / 65535 * REFERENCE_VOLTS
        print(f"A0 raw: {raw} | Meter: {gauge}% | A3 out (calculated): {volts_out:.2f} V")
        time.sleep(0.25)
finally:
    meter.duty_cycle = 0
    meter.deinit()
    pot.deinit()
