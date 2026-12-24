from __future__ import annotations

import json
import math
import random
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from dashboard import parse_activity_ts

_FIXTURE_PATH = Path(__file__).with_name("activities.json")
_DEMO_CODES = {"mock", "demo"}


def _shift_activity(activity: dict[str, Any], days: int) -> dict[str, Any]:
    shifted = deepcopy(activity)
    if days:
        delta = timedelta(days=days)
        for key in ("start_date", "start_date_local"):
            raw = shifted.get(key)
            if not raw:
                continue
            shifted[key] = (parse_activity_ts(raw) + delta).strftime("%Y-%m-%dT%H:%M:%SZ")
    return shifted


_RAW_FIXTURE: dict[str, Any] | None = None


def _raw_fixture() -> dict[str, Any]:
    global _RAW_FIXTURE
    if _RAW_FIXTURE is None:
        with _FIXTURE_PATH.open(encoding="utf-8") as handle:
            _RAW_FIXTURE = json.load(handle)
    return _RAW_FIXTURE


def load_fixture() -> dict[str, Any]:
    payload = _raw_fixture()
    activities = payload["activities"]
    newest_local = max(
        parse_activity_ts(activity["start_date_local"]).date()
        for activity in activities
    )
    offset = int(activities[0].get("utc_offset") or 0)
    today = (datetime.now(timezone.utc) + timedelta(seconds=offset)).date()
    shift_days = (today - newest_local).days
    return {
        "athlete": payload["athlete"],
        "activities": [_shift_activity(activity, shift_days) for activity in activities],
    }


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


def _synthetic_streams(activity: dict) -> dict[str, dict[str, list]]:
    distance_m = float(activity.get("distance") or 0)
    moving = float(activity.get("moving_time") or 1)
    elev = float(activity.get("total_elevation_gain") or 0)
    avg_hr = float(activity.get("average_heartrate") or 140)
    max_hr = float(activity.get("max_heartrate") or avg_hr + 20)
    rng = random.Random(int(activity.get("id") or 0))

    points = max(24, min(80, int(distance_m / 200) or 24))
    time_s = []
    distance = []
    heartrate = []
    altitude = []
    elapsed = 0.0
    previous_m = 0.0
    base_pace = moving / max(distance_m, 1)

    for i in range(points):
        t = i / (points - 1)
        meters = distance_m * t
        if i:
            wave = math.sin(t * math.pi * 3) * 0.08 + math.sin(t * math.pi * 7) * 0.04
            pace = max(base_pace * 0.7, base_pace * (1 + wave) + rng.uniform(-0.01, 0.01))
            elapsed += (meters - previous_m) * pace
        time_s.append(elapsed)
        distance.append(round(meters, 1))
        previous_m = meters
        hr = avg_hr + (max_hr - avg_hr) * (0.35 + 0.5 * math.sin(t * math.pi)) + rng.uniform(-4, 4)
        heartrate.append(round(hr, 1))
        alt = max(0, elev * math.sin(t * math.pi) * 0.85 + rng.uniform(-2, 2))
        altitude.append(round(alt, 1))

    if time_s[-1] > 0:
        scale = moving / time_s[-1]
        time_s = [round(value * scale, 1) for value in time_s]
    else:
        time_s = [round(moving * i / (points - 1), 1) for i in range(points)]

    return {
        "time": {"data": time_s},
        "distance": {"data": distance},
        "heartrate": {"data": heartrate},
        "altitude": {"data": altitude},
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

    def fetch_streams(self, athlete: dict, activity: dict) -> dict[str, dict[str, list]] | None:
        return _synthetic_streams(activity)
