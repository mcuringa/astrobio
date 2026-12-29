import csv
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scripts.generate_planets import generate_planets


class PlanetCatalogueTests(unittest.TestCase):
    def test_csv_order_ids_and_navigation_values_survive_regeneration(self):
        source = Path(__file__).resolve().parents[1] / 'svr/data/planets.csv'
        with source.open(encoding='utf-8-sig', newline='') as f:
            rows = list(csv.DictReader(f))

        with TemporaryDirectory() as directory:
            output = Path(directory) / 'planets.json'
            generate_planets(source, output)
            planets = json.loads(output.read_text(encoding='utf-8'))
            for row, planet in zip(rows, planets, strict=True):
                self.assertEqual(planet['planet_id'], int(row['planet_id']))
                self.assertEqual(planet['planet_name'], row['planet_name'])
                self.assertEqual(planet['tag_id'], 0)
                self.assertEqual(planet['distance_ly'], float(row['distance_ly']))
                self.assertEqual(planet['transit_sec'], int(row['transit_sec']))
                self.assertAlmostEqual(planet['distance_ly'], planet['transit_sec'] * 0.05)

            planets[0]['tag_id'] = '0012AB'
            output.write_text(json.dumps(planets[::-1]), encoding='utf-8')
            generate_planets(source, output)
            self.assertEqual(json.loads(output.read_text(encoding='utf-8')), planets)
