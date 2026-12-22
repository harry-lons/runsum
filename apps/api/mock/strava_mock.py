"""Strava mock helpers: fixture activities + dashboard aggregation."""

from __future__ import annotations

import json
import os
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from pathlib import Path
from typing import Any

from sport_sessions import (
    activity_sport,
    is_run,
    session_group,
    session_icon_label,
    sport_mix_rows,
    summarize_sessions,
)

MOCK_ATHLETE_ID = 900001
_FIXTURE_PATH = Path(__file__).with_name("activities.json")


def is_mock_mode() -> bool:
    return os.getenv("STRAVA_MOCK", "").lower() in ("1", "true", "yes", "on")


@lru_cache(maxsize=1)
def _load_fixture() -> dict[str, Any]:
    with _FIXTURE_PATH.open(encoding="utf-8") as handle:
        return json.load(handle)


def mock_athlete() -> dict[str, Any]:
    athlete = _load_fixture()["athlete"]
    return {
        "id": athlete["id"],
        "firstname": athlete["firstname"],
        "lastname": athlete["lastname"],
    }


def mock_login_tokens() -> tuple[str, str, datetime]:
    expires_at = datetime.now() + timedelta(days=30)
    return "mock-access-token", "mock-refresh-token", expires_at


def _parse_activity_ts(value: str) -> datetime:
    # Fixture uses Zulu ISO strings.
    if value.endswith("Z"):
        value = value[:-1] + "+00:00"
    return datetime.fromisoformat(value)


def mock_fetch_activities(after_epoch, before_epoch, page, per_page: int = 200) -> list[dict]:
    after = int(after_epoch)
    before = int(before_epoch)
    page = int(page)
    activities = _load_fixture()["activities"]

    filtered = []
    for activity in activities:
        ts = int(_parse_activity_ts(activity["start_date"]).timestamp())
        if after <= ts <= before:
            filtered.append(activity)

    # Newest first already; paginate like Strava.
    start = (page - 1) * per_page
    end = start + per_page
    return filtered[start:end]


def mock_get_activity(activity_id: int) -> dict | None:
    """Return one fixture activity by id, or None."""
    for activity in _load_fixture()["activities"]:
        if int(activity["id"]) == int(activity_id):
            return activity
    return None


def _synthetic_streams(activity: dict) -> dict[str, list]:
    """Build deterministic distance/pace/HR/elevation series for detail charts."""
    import math
    import random

    distance_m = float(activity.get("distance") or 0)
    moving = float(activity.get("moving_time") or 1)
    elev = float(activity.get("total_elevation_gain") or 0)
    avg_hr = float(activity.get("average_heartrate") or 140)
    max_hr = float(activity.get("max_heartrate") or avg_hr + 20)
    rng = random.Random(int(activity.get("id") or 0))

    points = max(24, min(80, int(distance_m / 200) or 24))
    distances_mi = []
    pace_sec = []
    heartrate = []
    altitude = []

    base_pace = (moving / max(_meters_to_miles(distance_m), 0.01)) if distance_m else 480
    for i in range(points):
        t = i / (points - 1)
        distances_mi.append(round(_meters_to_miles(distance_m) * t, 3))
        # mild undulation around average pace
        wave = math.sin(t * math.pi * 3) * 18 + math.sin(t * math.pi * 7) * 8
        pace_sec.append(round(max(240, base_pace + wave + rng.uniform(-6, 6)), 1))
        hr = avg_hr + (max_hr - avg_hr) * (0.35 + 0.5 * math.sin(t * math.pi)) + rng.uniform(-4, 4)
        heartrate.append(round(hr, 1))
        # climb then descent-ish profile
        alt = elev * math.sin(t * math.pi) * 0.85 + rng.uniform(-2, 2)
        altitude.append(round(max(0, alt) * 3.28084, 1))  # feet

    return {
        "distance_mi": distances_mi,
        "pace_sec_per_mi": pace_sec,
        "heartrate": heartrate,
        "altitude_ft": altitude,
    }


def serialize_activity_detail(activity: dict, *, include_streams: bool = True) -> dict[str, Any]:
    """Normalize a Strava summary/detail activity for the activity page."""
    dist = float(activity.get("distance") or 0)
    moving = float(activity.get("moving_time") or 0)
    sport = activity.get("type") or activity.get("sport_type")
    detail = {
        "id": activity.get("id"),
        "name": activity.get("name"),
        "type": sport,
        "start_date_local": activity.get("start_date_local") or activity.get("start_date"),
        "distance_mi": round(_meters_to_miles(dist), 2),
        "moving_time": int(moving),
        "moving_time_label": _format_duration(moving),
        "elapsed_time": int(activity.get("elapsed_time") or moving),
        "pace": _format_pace(dist, moving) if is_run(activity) else None,
        "elevation_ft": round((activity.get("total_elevation_gain") or 0) * 3.28084, 0),
        "average_heartrate": activity.get("average_heartrate"),
        "max_heartrate": activity.get("max_heartrate"),
        "average_speed_mph": round((activity.get("average_speed") or 0) * 2.23694, 2),
        "suffer_score": activity.get("suffer_score"),
        "strava_url": f"https://www.strava.com/activities/{activity.get('id')}",
        "mock": is_mock_mode(),
    }
    if include_streams and (is_mock_mode() or not activity.get("map", {}).get("summary_polyline")):
        detail["streams"] = _synthetic_streams(activity)
    else:
        detail["streams"] = None
    return detail


def _meters_to_miles(meters: float) -> float:
    return meters / 1609.344


def _format_pace(meters: float, moving_time: float) -> str | None:
    if not meters or not moving_time or meters < 1:
        return None
    # min per mile
    sec_per_mile = moving_time / _meters_to_miles(meters)
    if sec_per_mile <= 0 or sec_per_mile > 60 * 30:
        return None
    minutes = int(sec_per_mile // 60)
    seconds = int(sec_per_mile % 60)
    return f"{minutes}:{seconds:02d}"


def _format_duration(seconds: float) -> str:
    seconds = int(seconds or 0)
    hours = seconds // 3600
    minutes = (seconds % 3600) // 60
    secs = seconds % 60
    if hours:
        return f"{hours}h {minutes:02d}m"
    return f"{minutes}m {secs:02d}s"


def _activity_local_date(activity: dict):
    raw = activity.get("start_date_local") or activity.get("start_date")
    return _parse_activity_ts(raw).date()


def _athlete_today(activities: list[dict]):
    """Calendar 'today' in the athlete's offset when Strava provided one."""
    offset = 0
    newest = None
    for activity in activities:
        raw = activity.get("start_date")
        if not raw:
            continue
        ts = _parse_activity_ts(raw)
        if newest is None or ts > newest:
            newest = ts
            if activity.get("utc_offset") is not None:
                offset = int(activity["utc_offset"])
    return (datetime.now(timezone.utc) + timedelta(seconds=offset)).date()


def calendar_week_activity(activities: list[dict], today=None) -> tuple[int, int]:
    """Active days this calendar week (Monday start) and days elapsed including today."""
    today = today or _athlete_today(activities)
    days_elapsed = today.weekday() + 1  # Monday=1 … Sunday=7
    week_start = today - timedelta(days=today.weekday())
    active = {
        _activity_local_date(activity)
        for activity in activities
        if week_start <= _activity_local_date(activity) <= today
    }
    return len(active), days_elapsed


def _day_sports(activities: list[dict], limit: int = 3) -> list[dict[str, Any]]:
    """Unique sports that day, longest moving time first, capped at `limit`."""
    tallies: dict[str, dict[str, Any]] = {}
    for activity in activities:
        key, singular, _plural = session_group(activity_sport(activity))
        row = tallies.get(key)
        if row is None:
            tallies[key] = {
                "key": key,
                "label": session_icon_label(key, singular),
                "moving_s": 0,
            }
            row = tallies[key]
        row["moving_s"] += int(activity.get("moving_time") or 0)

    ranked = sorted(tallies.values(), key=lambda row: (-row["moving_s"], row["key"]))
    return ranked[:limit]


def build_heatmap(activities: list[dict], window_days: int, today=None) -> list[dict[str, Any]]:
    """One cell per calendar day in the dashboard window, oldest first."""
    today = today or _athlete_today(activities)
    start = today - timedelta(days=max(window_days, 1) - 1)
    by_day: dict[str, dict[str, Any]] = {}
    cursor = start
    while cursor <= today:
        by_day[cursor.isoformat()] = {
            "count": 0,
            "moving_s": 0.0,
            "distance_m": 0.0,
            "activities": [],
        }
        cursor += timedelta(days=1)

    for activity in activities:
        key = _activity_local_date(activity).isoformat()
        if key not in by_day:
            continue
        bucket = by_day[key]
        bucket["count"] += 1
        bucket["moving_s"] += float(activity.get("moving_time") or 0)
        bucket["distance_m"] += float(activity.get("distance") or 0)
        bucket["activities"].append(activity)

    peak = max((row["moving_s"] for row in by_day.values()), default=0)
    cells = []
    for key, row in by_day.items():
        moving = row["moving_s"]
        if moving <= 0:
            level = 0
        elif peak <= 0:
            level = 1
        else:
            level = min(4, max(1, int((moving / peak) * 4 + 0.999)))
        cells.append({
            "date": key,
            "count": int(row["count"]),
            "moving_s": int(moving),
            "moving_time_label": _format_duration(moving),
            "distance_mi": round(_meters_to_miles(row["distance_m"]), 2),
            "level": level,
            "sports": _day_sports(row["activities"]),
        })
    return cells


def _week_start(dt: datetime) -> datetime:
    local = dt.astimezone(timezone.utc)
    monday = local - timedelta(days=local.weekday())
    return monday.replace(hour=0, minute=0, second=0, microsecond=0)


def build_dashboard_payload(activities: list[dict], window_days: int = 28) -> dict[str, Any]:
    """Aggregate a Strava activity list into dashboard sections."""
    now = datetime.now(timezone.utc)
    window_start = now - timedelta(days=window_days)

    in_window = []
    for activity in activities:
        ts = _parse_activity_ts(activity["start_date"])
        if ts >= window_start:
            in_window.append(activity)

    runs = [a for a in in_window if is_run(a)]
    sessions = summarize_sessions(in_window)

    total_distance = sum(a.get("distance") or 0 for a in in_window)
    total_moving = sum(a.get("moving_time") or 0 for a in in_window)
    run_distance = sum(a.get("distance") or 0 for a in runs)
    run_moving = sum(a.get("moving_time") or 0 for a in runs)
    elev = sum(a.get("total_elevation_gain") or 0 for a in in_window)

    # Weekly buckets covering the window
    weeks: dict[str, dict[str, float]] = {}
    cursor = _week_start(window_start)
    end_week = _week_start(now)
    while cursor <= end_week:
        key = cursor.date().isoformat()
        weeks[key] = {"distance_m": 0.0, "moving_s": 0.0, "run_distance_m": 0.0, "run_moving_s": 0.0, "count": 0}
        cursor += timedelta(days=7)

    for activity in in_window:
        ts = _parse_activity_ts(activity["start_date"])
        key = _week_start(ts).date().isoformat()
        if key not in weeks:
            weeks[key] = {"distance_m": 0.0, "moving_s": 0.0, "run_distance_m": 0.0, "run_moving_s": 0.0, "count": 0}
        bucket = weeks[key]
        dist = float(activity.get("distance") or 0)
        moving = float(activity.get("moving_time") or 0)
        bucket["distance_m"] += dist
        bucket["moving_s"] += moving
        bucket["count"] += 1
        if is_run(activity):
            bucket["run_distance_m"] += dist
            bucket["run_moving_s"] += moving

    weekly = []
    for key in sorted(weeks.keys()):
        bucket = weeks[key]
        weekly.append({
            "week_start": key,
            "distance_mi": round(_meters_to_miles(bucket["distance_m"]), 2),
            "run_distance_mi": round(_meters_to_miles(bucket["run_distance_m"]), 2),
            "activities": int(bucket["count"]),
            "avg_run_pace": _format_pace(bucket["run_distance_m"], bucket["run_moving_s"]),
        })

    active_days_this_week, days_this_week = calendar_week_activity(in_window)

    recent = []
    for activity in sorted(in_window, key=lambda a: a["start_date"], reverse=True)[:15]:
        dist = float(activity.get("distance") or 0)
        moving = float(activity.get("moving_time") or 0)
        recent.append({
            "id": activity.get("id"),
            "name": activity.get("name"),
            "type": activity.get("type") or activity.get("sport_type"),
            "start_date_local": activity.get("start_date_local") or activity.get("start_date"),
            "distance_mi": round(_meters_to_miles(dist), 2),
            "moving_time": int(moving),
            "moving_time_label": _format_duration(moving),
            "pace": _format_pace(dist, moving) if is_run(activity) else None,
            "elevation_ft": round((activity.get("total_elevation_gain") or 0) * 3.28084, 0),
            "average_heartrate": activity.get("average_heartrate"),
            "strava_url": f"https://www.strava.com/activities/{activity.get('id')}",
        })

    highlights = []
    if runs:
        longest = max(runs, key=lambda a: a.get("distance") or 0)
        fastest = min(
            (a for a in runs if (a.get("distance") or 0) >= 3000),
            key=lambda a: (a.get("moving_time") or 1) / max(a.get("distance") or 1, 1),
            default=None,
        )
        climbiest = max(runs, key=lambda a: a.get("total_elevation_gain") or 0)
        highlights.append({
            "label": "Longest run",
            "name": longest.get("name"),
            "value": f"{_meters_to_miles(longest.get('distance') or 0):.1f} mi",
            "id": longest.get("id"),
        })
        if fastest:
            highlights.append({
                "label": "Fastest pace (≥3 mi)",
                "name": fastest.get("name"),
                "value": _format_pace(fastest.get("distance") or 0, fastest.get("moving_time") or 0) + " /mi",
                "id": fastest.get("id"),
            })
        highlights.append({
            "label": "Most elevation",
            "name": climbiest.get("name"),
            "value": f"{(climbiest.get('total_elevation_gain') or 0) * 3.28084:.0f} ft",
            "id": climbiest.get("id"),
        })

    sport_mix = sport_mix_rows(in_window, _meters_to_miles)
    heatmap = build_heatmap(in_window, window_days)

    return {
        "window_days": window_days,
        "heatmap": heatmap,
        "as_of": now.isoformat(),
        "summary": {
            "activity_count": len(in_window),
            "run_count": len(runs),
            "sessions": sessions,
            "distance_mi": round(_meters_to_miles(total_distance), 2),
            "moving_time_label": _format_duration(total_moving),
            "moving_time_s": int(total_moving),
            "avg_run_pace": _format_pace(run_distance, run_moving),
            "elevation_ft": round(elev * 3.28084, 0),
            "active_days_this_week": active_days_this_week,
            "days_this_week": days_this_week,
        },
        "weekly": weekly,
        "recent": recent,
        "highlights": highlights,
        "sport_mix": sport_mix,
        "mock": is_mock_mode(),
    }
