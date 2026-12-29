import csv
import json
from pathlib import Path

import numpy as np


def num(row, key):
    return float(row[key]) if row[key].strip() else None


def temperatures(row, rng):
    months = np.arange(-24, 0)
    days = (months + 0.5) * 365.25 / 12
    phase = 2 * np.pi * days / num(row, 'orbital_period_days')
    phase += np.deg2rad(num(row, 'temp_season_phase_deg'))
    means = num(row, 'temp_mean_c') + num(row, 'temp_seasonal_amplitude_c') * np.sin(phase)
    means += rng.normal(0, num(row, 'temp_monthly_noise_sd_c'), 24)
    samples = rng.normal(means[:, None], num(row, 'temp_spatial_sd_c'), (24, 1500))
    samples = np.maximum(samples, -273.15)
    keys = ('min', 'q1', 'median', 'q3', 'max')
    return [dict(month=int(month), **dict(zip(keys, np.round(np.percentile(sample, [0,25,50,75,100]), 1).tolist())))
            for month, sample in zip(months, samples)]


def seismic(row, rng):
    rate = num(row, 'quake_rate_m4_per_year')
    if rate is None:
        return None
    b = num(row, 'quake_b_value')
    maximum = num(row, 'quake_max_magnitude')
    cv = num(row, 'quake_monthly_rate_cv')
    sigma = np.sqrt(np.log1p(cv**2))
    rates = rate / 12 * rng.lognormal(-sigma**2 / 2, sigma, 1200)
    counts = rng.poisson(rates)
    # Truncated Gutenberg–Richter distribution, conditional on M >= 4.
    tail = 10 ** (-b * (maximum - 4))
    p_major = (10 ** (-b * 2) - tail) / (1 - tail) if maximum > 6 else 0
    major_counts = rng.binomial(counts, p_major)
    events = []
    for month, count in zip(range(-1200, 0), major_counts):
        if not count:
            continue
        times = (month + rng.random(count)) / 12
        mags = 6 - np.log10(1 - rng.random(count) * (1 - 10 ** (-b * (maximum - 6)))) / b
        events.extend({'year': round(float(t), 5), 'magnitude': round(float(m), 2)} for t, m in zip(times, mags))
    return {'monthly': [{'month': m, 'count': int(c)} for m, c in zip(range(-24, 0), counts[-24:])],
            'major_events': sorted(events, key=lambda e: e['year'])}


def parse_value(key, value):
    if key == 'planet_id':
        return int(value)
    if key == 'tag_id':
        # NFC UIDs are hexadecimal byte strings, including any leading zeroes.
        return value.strip().upper() if value.strip() not in ('', '0') else 0
    if not value.strip():
        return None
    if key == 'distance_ly':
        return float(value)
    if key == 'transit_sec':
        return int(value)
    try:
        return int(value)
    except ValueError:
        try:
            return float(value)
        except ValueError:
            return value


def planet(row):
    temp_seed, quake_seed = np.random.SeedSequence(int(row['simulation_seed'])).spawn(2)
    data = {key: parse_value(key, value) for key, value in row.items()}
    data['temperature'] = temperatures(row, np.random.default_rng(temp_seed))
    quakes = seismic(row, np.random.default_rng(quake_seed))
    data['seismic_monthly'] = quakes['monthly'] if quakes is not None else None
    data['seismic_events'] = quakes['major_events'] if quakes is not None else None
    return data


def format_planets(planets):
    """Pretty-print metadata, keeping each generated dataset on one line."""
    blocks = []
    for data in planets:
        fields = [
            '    ' + json.dumps(key, ensure_ascii=False) + ': '
            + json.dumps(value, ensure_ascii=False, allow_nan=False,
                         separators=(',', ':'))
            for key, value in data.items()
        ]
        blocks.append('  {\n' + ',\n'.join(fields) + '\n  }')
    return '[\n' + ',\n'.join(blocks) + '\n]\n'


def generate_planets(source, output):
    source, output = Path(source), Path(output)
    with source.open(encoding='utf-8-sig', newline='') as f:
        planets = [planet(row) for row in csv.DictReader(f)]
    ids = [p['planet_id'] for p in planets]
    if len(set(ids)) != len(ids):
        raise ValueError('Duplicate planet_id in catalogue')

    # The scanner saves assignments in the local JSON. CSV rows can move.
    if output.is_file():
        previous = json.loads(output.read_text(encoding='utf-8'))
        tags = {p['planet_id']: p['tag_id'] for p in previous}
        for p in planets:
            if p['tag_id'] == 0:
                p['tag_id'] = tags.get(p['planet_id'], 0)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(format_planets(planets), encoding='utf-8')
    print(f'Generated {len(planets)} planets: {output}')
    return planets
