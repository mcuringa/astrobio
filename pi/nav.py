"""Standalone Raspberry Pi navigation controller; hardware is configured in TOML."""

import argparse
import json
import logging
import math
from pathlib import Path
import queue
import signal
import threading
import time
import tomllib
from urllib.request import Request, urlopen

LOG = logging.getLogger("navigation")
DEFAULT_CONFIG = Path(__file__).with_name("config.toml")


class Navigation:
    """Track button edges and filtered distance independently of hardware/network I/O."""

    def __init__(self, hysteresis=0.75):
        self.pitch = 0
        self.yaw = 0
        self.distance = None
        self.hysteresis = hysteresis
        self.pending = True
        self.launch_pending = False
        self.last_attempt = None
        self.last_launch_attempt = None

    def press(self, name):
        if name == "launch":
            self.launch_pending = True
            LOG.info("Launch button pressed")
            return
        changes = {"pitch_up": (1, 0), "pitch_down": (-1, 0),
                   "yaw_up": (0, 1), "yaw_down": (0, -1)}
        pitch, yaw = changes[name]
        self.pitch += pitch
        self.yaw += yaw
        self.pending = True
        LOG.info("Pitch: %s, Yaw: %s", self.pitch, self.yaw)

    def read_distance(self, percent):
        if not math.isfinite(percent):
            raise ValueError("Distance reading must be finite")
        percent = max(0.0, min(100.0, percent))
        if self.distance is None or abs(percent - self.distance) >= self.hysteresis:
            updated = round(percent)
            if updated != self.distance:
                self.distance = updated
                self.pending = True
                LOG.info("Distance: %s%%", updated)

    def send_pending(self, post, now, retry_seconds):
        if self.launch_pending and (self.last_launch_attempt is None or
                                    now - self.last_launch_attempt >= retry_seconds):
            self.last_launch_attempt = now
            try:
                post("/api/events", {"engine": "launch"})
            except Exception:
                LOG.exception("Unable to send launch event; will retry")
            else:
                self.launch_pending = False
                self.last_launch_attempt = None
                LOG.info("Launch event accepted")
        if self.pending and self.distance is not None and (self.last_attempt is None or
                                                          now - self.last_attempt >= retry_seconds):
            self.last_attempt = now
            try:
                post("/api/nav", {"pitch": self.pitch, "yaw": self.yaw, "distance": self.distance})
            except Exception:
                LOG.exception("Unable to send navigation update; will retry")
            else:
                self.pending = False
                self.last_attempt = None


def post_json(server_url, path, body, timeout):
    request = Request(server_url.rstrip("/") + path, data=json.dumps(body).encode(),
                      headers={"Content-Type": "application/json"}, method="POST")
    with urlopen(request, timeout=timeout) as response:
        if not 200 <= response.status < 300:
            raise RuntimeError(f"Request failed: {response.status}")
