import unittest
from nav import Navigation


class NavigationTests(unittest.TestCase):
    def test_buttons_and_distance_hysteresis(self):
        nav = Navigation()
        nav.press("pitch_up")
        nav.press("pitch_up")
        nav.press("pitch_down")
        nav.press("yaw_down")
        self.assertEqual((nav.pitch, nav.yaw), (1, -1))
        nav.read_distance(21)
        for reading in [21.49, 21.51] * 10:
            nav.read_distance(reading)
            self.assertEqual(nav.distance, 21)
        nav.read_distance(21.75)
        self.assertEqual(nav.distance, 22)
        nav.read_distance(21.25)
        self.assertEqual(nav.distance, 21)
        nav.read_distance(100)
        self.assertEqual(nav.distance, 100)

    def test_initial_update_launch_and_network_retry(self):
        nav = Navigation()
        nav.read_distance(50)
        calls = []
        def failed(path, body):
            calls.append((path, body))
            raise OSError("offline")
        nav.press("launch")
        with self.assertLogs("navigation", level="ERROR"):
            nav.send_pending(failed, 0, 2)
        self.assertTrue(nav.pending)
        self.assertTrue(nav.launch_pending)
        nav.send_pending(lambda *args: calls.append(args), 1, 2)
        self.assertEqual(len(calls), 2)
        nav.press("pitch_up")
        nav.send_pending(lambda *args: calls.append(args), 2, 2)
        self.assertEqual(calls[-2:], [("/api/events", {"engine": "launch"}),
                                     ("/api/nav", {"pitch": 1, "yaw": 0, "distance": 50})])
        self.assertFalse(nav.pending)
        self.assertFalse(nav.launch_pending)
        nav.send_pending(lambda *args: calls.append(args), 3, 2)
        self.assertEqual(len(calls), 4)


if __name__ == "__main__":
    unittest.main()
