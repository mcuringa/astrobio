import time
import board
import analogio
import pwmio
import config
import util

print("[micro] running air.py")

PIN_PAIRS = (
    (board.A0, board.A3),
    (board.A1, board.TX),
    (board.A2, board.RX),
)
MIN_ADC = 0
# Calibrated maximum potentiometer reading.
MAX_ADC = 62000
PWM_FREQUENCY = 1000
REFERENCE_VOLTS = 3.3
FULL_SCALE_VOLTS = 3.0
STABLE_SECONDS = 3
RETRY_SECONDS = 2
PERCENT_HYSTERESIS = 0.75


def pot_to_100(raw):
    """Map a linear potentiometer reading to a continuous percentage."""
    fraction = (raw - MIN_ADC) / (MAX_ADC - MIN_ADC)
    return max(0.0, min(1.0, fraction)) * 100


def stable_percent(percent, previous):
    """Hold the integer percentage through small fluctuations at a boundary."""
    if previous is None or abs(percent - previous) >= PERCENT_HYSTERESIS:
        return round(percent)
    return previous


def gauge_to_duty(gauge):
    """Map 0–100 to the PWM duty cycle for an average of 0–3 V."""
    fraction = max(0.0, min(100.0, gauge)) / 100
    return int(fraction * FULL_SCALE_VOLTS / REFERENCE_VOLTS * 65535)


print("Air gauge debug: Oxygen (A0), Nitrogen (A2), Argon (A1)")
pots = []
meters = []
events_url = config.addresses.API_SERVER.rstrip("/") + "/api/events"
requests = util.get_requests()
previous_percentages = None
last_broadcast = None
stable_since = None
last_attempt = None

try:
    for pot_pin, meter_pin in PIN_PAIRS:
        pots.append(analogio.AnalogIn(pot_pin))
        meters.append(pwmio.PWMOut(meter_pin, frequency=PWM_FREQUENCY, duty_cycle=0))

    while True:
        percentages = []
        for index, (pot, meter) in enumerate(zip(pots, meters)):
            raw = pot.value
            gauge = pot_to_100(raw)
            # A2's potentiometer is mounted with its outer wires reversed.
            if index == 2:
                gauge = 100 - gauge
            previous = previous_percentages[index] if previous_percentages is not None else None
            gauge = stable_percent(gauge, previous)
            percentages.append(gauge)
            meter.duty_cycle = gauge_to_duty(gauge)
        print(
            f"Oxygen: {percentages[0]}% | Nitrogen: {percentages[2]}% | Argon: {percentages[1]}%"
        )
        now = time.monotonic()
        if percentages != previous_percentages:
            previous_percentages = percentages
            stable_since = now

        if (
            percentages != last_broadcast
            and now - stable_since >= STABLE_SECONDS
            and (last_attempt is None or now - last_attempt >= RETRY_SECONDS)
        ):
            last_attempt = now
            event = {"air": {
                "oxygen": percentages[0],
                "nitrogen": percentages[2],
                "argon": percentages[1],
            }}
            try:
                print(f"Sending event: {event}")
                with requests.post(events_url, json=event, timeout=5) as response:
                    if response.status_code < 200 or response.status_code >= 300:
                        raise RuntimeError(f"Event request failed: {response.status_code}")
                print(f"Air event broadcast accepted: {event}")
                last_broadcast = percentages
                last_attempt = None
            except Exception as error:
                print(f"Air event request failed; retrying: {error}")
        time.sleep(0.25)
finally:
    for meter in meters:
        meter.duty_cycle = 0
        meter.deinit()
    for pot in pots:
        pot.deinit()
