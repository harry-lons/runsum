from __future__ import annotations

import json
import math
import random
from datetime import datetime, timedelta
from functools import lru_cache
from pathlib import Path
from typing import Any

from dashboard import meters_to_miles, parse_activity_ts

_FIXTURE_PATH = Path(__file__).with_name("activities.json")
_DEMO_CODES = {"mock", "demo"}


@lru_cache(maxsize=1)
def load_fixture() -> dict[str, Any]:
    with _FIXTURE_PATH.open(encoding="utf-8") as handle:
        return json.load(handle)


def fetch_fixture_activities(after_epoch, before_epoch, page, per_page: int = 200) -> list[dict]:
    after = int(after_epoch)
    before = int(before_epoch)
    page = int(page)
    filtered = []
    for activity in load_fixture()["activities"]:
        ts = int(parse_activity_ts(activity["start_date"]).timestamp())
        if after <= ts <= before:
            filtered.append(activity)
    start = (page - 1) * per_page
    return filtered[start:start + per_page]


def _synthetic_streams(activity: dict) -> dict[str, list]:
    distance_m = float(activity.get("distance") or 0)
    moving = float(activity.get("moving_time") or 1)
    elev = float(activity.get("total_elevation_gain") or 0)
    avg_hr = float(activity.get("average_heartrate") or 140)
    max_hr = float(activity.get("max_heartrate") or avg_hr + 20)
    rng = random.Random(int(activity.get("id") or 0))

    points = max(24, min(80, int(distance_m / 200) or 24))
    distances_m = []
    distances_mi = []
    pace_sec = []
    heartrate = []
    altitude_m = []
    altitude_ft = []

    base_pace = (moving / max(meters_to_miles(distance_m), 0.01)) if distance_m else 480
    for i in range(points):
        t = i / (points - 1)
        meters = distance_m * t
        distances_m.append(round(meters, 1))
        distances_mi.append(round(meters_to_miles(meters), 3))
        wave = math.sin(t * math.pi * 3) * 18 + math.sin(t * math.pi * 7) * 8
        pace_sec.append(round(max(240, base_pace + wave + rng.uniform(-6, 6)), 1))
        hr = avg_hr + (max_hr - avg_hr) * (0.35 + 0.5 * math.sin(t * math.pi)) + rng.uniform(-4, 4)
        heartrate.append(round(hr, 1))
        alt = max(0, elev * math.sin(t * math.pi) * 0.85 + rng.uniform(-2, 2))
        altitude_m.append(round(alt, 1))
        altitude_ft.append(round(alt * 3.28084, 1))

    return {
        "distance_m": distances_m,
        "distance_mi": distances_mi,
        "pace_sec_per_mi": pace_sec,
        "heartrate": heartrate,
        "altitude_m": altitude_m,
        "altitude_ft": altitude_ft,
    }


class MockStravaClient:
    is_mock = True

    def exchange_code(self, code: str) -> tuple[str, str, datetime]:
        if code not in _DEMO_CODES:
            raise ValueError("Mock Strava login requires code mock or demo")
        expires_at = datetime.now() + timedelta(days=30)
        return "mock-access-token", "mock-refresh-token", expires_at

    def get_athlete(self, access_token: str) -> dict[str, Any]:
        athlete = load_fixture()["athlete"]
        return {
            "id": athlete["id"],
            "firstname": athlete["firstname"],
            "lastname": athlete["lastname"],
        }

    def refresh_token(self, refresh_token: str) -> tuple[str, datetime]:
        return "mock-access-token", datetime.now() + timedelta(days=30)

    def fetch_activities(self, athlete: dict, after_epoch, before_epoch, page) -> list[dict]:
        return fetch_fixture_activities(after_epoch, before_epoch, page)

    def fetch_activity(self, athlete: dict, activity_id: int) -> dict | None:
        for activity in load_fixture()["activities"]:
            if int(activity["id"]) == int(activity_id):
                return activity
        return None

    def fetch_streams(self, athlete: dict, activity: dict) -> dict[str, list] | None:
        return _synthetic_streams(activity)
