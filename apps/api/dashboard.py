from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from typing import Any

from sport_sessions import (
    activity_sport,
    is_run,
    session_group,
    session_icon_label,
    sport_mix_rows,
    summarize_sessions,
)


def parse_activity_ts(value: str) -> datetime:
    if value.endswith("Z"):
        value = value[:-1] + "+00:00"
    return datetime.fromisoformat(value)


def meters_to_miles(meters: float) -> float:
    return meters / 1609.344


def format_pace(meters: float, moving_time: float) -> str | None:
    if not meters or not moving_time or meters < 1:
        return None
    sec_per_mile = moving_time / meters_to_miles(meters)
    if sec_per_mile <= 0 or sec_per_mile > 60 * 30:
        return None
    minutes = int(sec_per_mile // 60)
    seconds = int(sec_per_mile % 60)
    return f"{minutes}:{seconds:02d}"


def format_duration(seconds: float) -> str:
    seconds = int(seconds or 0)
    hours = seconds // 3600
    minutes = (seconds % 3600) // 60
    secs = seconds % 60
    if hours:
        return f"{hours}h {minutes:02d}m"
    return f"{minutes}m {secs:02d}s"


def activity_local_date(activity: dict):
    # start_date_local is already the activity's local clock time. Strava still
    # suffixes it with Z, so take the calendar date from that timestamp as
    # written instead of converting it into another timezone.
    raw = activity.get("start_date_local") or activity.get("start_date")
    return parse_activity_ts(raw).date()


def athlete_today(activities: list[dict]):
    offset = 0
    newest = None
    for activity in activities:
        raw = activity.get("start_date")
        if not raw:
            continue
        ts = parse_activity_ts(raw)
        if newest is None or ts > newest:
            newest = ts
            if activity.get("utc_offset") is not None:
                offset = int(activity["utc_offset"])
    return (datetime.now(timezone.utc) + timedelta(seconds=offset)).date()


def calendar_week_activity(activities: list[dict], today=None) -> tuple[int, int]:
    today = today or athlete_today(activities)
    days_elapsed = today.weekday() + 1
    week_start = today - timedelta(days=today.weekday())
    active = {
        activity_local_date(activity)
        for activity in activities
        if week_start <= activity_local_date(activity) <= today
    }
    return len(active), days_elapsed


def _day_sports(activities: list[dict], limit: int = 3) -> list[dict[str, Any]]:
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
    today = today or athlete_today(activities)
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
        key = activity_local_date(activity).isoformat()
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
            level = min(4, max(1, math.ceil((moving / peak) * 4)))
        cells.append({
            "date": key,
            "count": int(row["count"]),
            "moving_s": int(moving),
            "moving_time_label": format_duration(moving),
            "distance_mi": round(meters_to_miles(row["distance_m"]), 2),
            "level": level,
            "sports": _day_sports(row["activities"]),
        })
    return cells


def _week_start(dt: datetime) -> datetime:
    local = dt.astimezone(timezone.utc)
    monday = local - timedelta(days=local.weekday())
    return monday.replace(hour=0, minute=0, second=0, microsecond=0)


def serialize_activity_detail(activity: dict) -> dict[str, Any]:
    dist = float(activity.get("distance") or 0)
    moving = float(activity.get("moving_time") or 0)
    sport = activity.get("type") or activity.get("sport_type")
    return {
        "id": activity.get("id"),
        "name": activity.get("name"),
        "type": sport,
        "start_date_local": activity.get("start_date_local") or activity.get("start_date"),
        "distance_mi": round(meters_to_miles(dist), 2),
        "moving_time": int(moving),
        "moving_time_label": format_duration(moving),
        "elapsed_time": int(activity.get("elapsed_time") or moving),
        "pace": format_pace(dist, moving) if is_run(activity) else None,
        "elevation_ft": round((activity.get("total_elevation_gain") or 0) * 3.28084, 0),
        "average_heartrate": activity.get("average_heartrate"),
        "max_heartrate": activity.get("max_heartrate"),
        "average_speed_mph": round((activity.get("average_speed") or 0) * 2.23694, 2),
        "suffer_score": activity.get("suffer_score"),
        "strava_url": f"https://www.strava.com/activities/{activity.get('id')}",
    }


def chart_streams_from_strava(raw_streams: dict | None) -> dict[str, list] | None:
    if not raw_streams:
        return None

    distance = (raw_streams.get("distance") or {}).get("data") or []
    time_s = (raw_streams.get("time") or {}).get("data") or []
    heartrate = (raw_streams.get("heartrate") or {}).get("data") or []
    altitude = (raw_streams.get("altitude") or {}).get("data") or []
    if len(distance) < 2 or len(time_s) != len(distance):
        return None

    distances_mi = []
    pace_sec = []
    heartrate_series = []
    altitude_ft = []
    previous_pace = None

    for i, meters in enumerate(distance):
        distances_mi.append(round(meters_to_miles(float(meters)), 3))
        if i == 0:
            pace = previous_pace
        else:
            delta_m = float(meters) - float(distance[i - 1])
            delta_t = float(time_s[i]) - float(time_s[i - 1])
            if delta_m > 0 and delta_t > 0:
                pace = delta_t / meters_to_miles(delta_m)
            else:
                pace = previous_pace
        if pace is not None:
            previous_pace = pace
        pace_sec.append(round(pace, 1) if pace is not None else None)
        heartrate_series.append(heartrate[i] if i < len(heartrate) else None)
        altitude_ft.append(
            round(float(altitude[i]) * 3.28084, 1) if i < len(altitude) else None
        )

    if pace_sec[0] is None and len(pace_sec) > 1:
        pace_sec[0] = pace_sec[1]

    return {
        "distance_mi": distances_mi,
        "pace_sec_per_mi": pace_sec,
        "heartrate": heartrate_series,
        "altitude_ft": altitude_ft,
    }


def build_dashboard_payload(activities: list[dict], window_days: int = 28) -> dict[str, Any]:
    now = datetime.now(timezone.utc)
    window_start = now - timedelta(days=window_days)

    in_window = []
    for activity in activities:
        ts = parse_activity_ts(activity["start_date"])
        if ts >= window_start:
            in_window.append(activity)

    runs = [a for a in in_window if is_run(a)]
    sessions = summarize_sessions(in_window)

    total_distance = sum(a.get("distance") or 0 for a in in_window)
    total_moving = sum(a.get("moving_time") or 0 for a in in_window)
    run_distance = sum(a.get("distance") or 0 for a in runs)
    run_moving = sum(a.get("moving_time") or 0 for a in runs)
    elev = sum(a.get("total_elevation_gain") or 0 for a in in_window)

    weeks: dict[str, dict[str, float]] = {}
    cursor = _week_start(window_start)
    end_week = _week_start(now)
    while cursor <= end_week:
        key = cursor.date().isoformat()
        weeks[key] = {"distance_m": 0.0, "moving_s": 0.0, "run_distance_m": 0.0, "run_moving_s": 0.0, "count": 0}
        cursor += timedelta(days=7)

    for activity in in_window:
        ts = parse_activity_ts(activity["start_date"])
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
            "distance_mi": round(meters_to_miles(bucket["distance_m"]), 2),
            "run_distance_mi": round(meters_to_miles(bucket["run_distance_m"]), 2),
            "activities": int(bucket["count"]),
            "avg_run_pace": format_pace(bucket["run_distance_m"], bucket["run_moving_s"]),
        })

    active_days_this_week, days_this_week = calendar_week_activity(in_window)

    recent = []
    for activity in sorted(in_window, key=lambda a: a["start_date"], reverse=True):
        dist = float(activity.get("distance") or 0)
        moving = float(activity.get("moving_time") or 0)
        recent.append({
            "id": activity.get("id"),
            "name": activity.get("name"),
            "type": activity.get("type") or activity.get("sport_type"),
            "start_date_local": activity.get("start_date_local") or activity.get("start_date"),
            "distance_mi": round(meters_to_miles(dist), 2),
            "moving_time": int(moving),
            "moving_time_label": format_duration(moving),
            "pace": format_pace(dist, moving) if is_run(activity) else None,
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
            "value": f"{meters_to_miles(longest.get('distance') or 0):.1f} mi",
            "id": longest.get("id"),
        })
        if fastest:
            highlights.append({
                "label": "Fastest pace (≥3 mi)",
                "name": fastest.get("name"),
                "value": format_pace(fastest.get("distance") or 0, fastest.get("moving_time") or 0) + " /mi",
                "id": fastest.get("id"),
            })
        highlights.append({
            "label": "Most elevation",
            "name": climbiest.get("name"),
            "value": f"{(climbiest.get('total_elevation_gain') or 0) * 3.28084:.0f} ft",
            "id": climbiest.get("id"),
        })

    return {
        "window_days": window_days,
        "heatmap": build_heatmap(in_window, window_days),
        "as_of": now.isoformat(),
        "summary": {
            "activity_count": len(in_window),
            "run_count": len(runs),
            "sessions": sessions,
            "distance_mi": round(meters_to_miles(total_distance), 2),
            "moving_time_label": format_duration(total_moving),
            "moving_time_s": int(total_moving),
            "avg_run_pace": format_pace(run_distance, run_moving),
            "elevation_ft": round(elev * 3.28084, 0),
            "active_days_this_week": active_days_this_week,
            "days_this_week": days_this_week,
        },
        "weekly": weekly,
        "recent": recent,
        "highlights": highlights,
        "sport_mix": sport_mix_rows(in_window, meters_to_miles),
    }
