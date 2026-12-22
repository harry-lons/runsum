"""Map Strava sport types to the words people use for one session."""

from __future__ import annotations

import re
from typing import Any

# Prefer sport_type (newer, more specific). Fall back to the legacy type field.
# Related Strava types share one session noun so TrailRun counts as a run,
# MountainBikeRide as a ride, WeightTraining as a lift.

_GROUPS: list[tuple[str, str, str, frozenset[str]]] = [
    ("run", "run", "runs", frozenset({"Run", "TrailRun", "VirtualRun"})),
    (
        "ride",
        "ride",
        "rides",
        frozenset({
            "Ride",
            "VirtualRide",
            "MountainBikeRide",
            "GravelRide",
            "EBikeRide",
            "EMountainBikeRide",
            "Velomobile",
            "Handcycle",
        }),
    ),
    ("lift", "lift", "lifts", frozenset({"WeightTraining"})),
    ("swim", "swim", "swims", frozenset({"Swim"})),
    ("walk", "walk", "walks", frozenset({"Walk"})),
    ("hike", "hike", "hikes", frozenset({"Hike"})),
    ("volleyball", "Volleyball session", "Volleyball sessions", frozenset({"Volleyball"})),
    (
        "workout",
        "workout",
        "workouts",
        frozenset({"Workout", "Crossfit", "HighIntensityIntervalTraining"}),
    ),
    ("yoga", "yoga session", "yoga sessions", frozenset({"Yoga", "Pilates"})),
]

_TYPE_TO_GROUP = {
    sport: (key, singular, plural)
    for key, singular, plural, sports in _GROUPS
    for sport in sports
}

# Stable reading order for the dashboard lede.
_GROUP_ORDER = [key for key, *_ in _GROUPS]

_ICON_LABELS = {
    "run": "Run",
    "ride": "Ride",
    "lift": "Lift",
    "swim": "Swim",
    "walk": "Walk",
    "hike": "Hike",
    "volleyball": "Volleyball",
    "workout": "Workout",
    "yoga": "Yoga",
}


def activity_sport(activity: dict[str, Any]) -> str:
    return activity.get("sport_type") or activity.get("type") or "Workout"


def is_run(activity: dict[str, Any]) -> bool:
    return session_group(activity_sport(activity))[0] == "run"


def is_ride(activity: dict[str, Any]) -> bool:
    return session_group(activity_sport(activity))[0] == "ride"


def session_group(sport: str) -> tuple[str, str, str]:
    """Return (group key, singular label, plural label) for a Strava sport."""
    if sport in _TYPE_TO_GROUP:
        return _TYPE_TO_GROUP[sport]
    words = re.sub(r"([a-z])([A-Z])", r"\1 \2", sport or "Activity")
    label = words[:1].upper() + words[1:]
    return (f"other:{sport or 'Activity'}", f"{label} session", f"{label} sessions")


def session_icon_label(key: str, singular: str) -> str:
    """Short sport name for calendar icons and tooltips."""
    if key in _ICON_LABELS:
        return _ICON_LABELS[key]
    if singular.endswith(" session"):
        name = singular[: -len(" session")]
        return name[:1].upper() + name[1:]
    return singular[:1].upper() + singular[1:]


def format_session_count(count: int, singular: str, plural: str) -> str:
    noun = singular if count == 1 else plural
    return f"{count} {noun}"


def summarize_sessions(activities: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Count sessions by group. Omits groups with zero activities."""
    tallies: dict[str, dict[str, Any]] = {}
    for activity in activities:
        key, singular, plural = session_group(activity_sport(activity))
        row = tallies.get(key)
        if row is None:
            tallies[key] = {
                "key": key,
                "count": 1,
                "singular": singular,
                "plural": plural,
            }
        else:
            row["count"] += 1

    def sort_key(row: dict[str, Any]) -> tuple:
        key = row["key"]
        if key in _GROUP_ORDER:
            return (0, _GROUP_ORDER.index(key), 0, key)
        return (1, 0, -row["count"], key)

    sessions = []
    for row in sorted(tallies.values(), key=sort_key):
        sessions.append({
            "key": row["key"],
            "count": row["count"],
            "label": format_session_count(row["count"], row["singular"], row["plural"]),
        })
    return sessions


def sport_mix_rows(activities: list[dict[str, Any]], meters_to_miles) -> list[dict[str, Any]]:
    """Distance + count by session group, same labels as the lede."""
    buckets: dict[str, dict[str, Any]] = {}
    for activity in activities:
        key, singular, plural = session_group(activity_sport(activity))
        bucket = buckets.setdefault(key, {
            "key": key,
            "singular": singular,
            "plural": plural,
            "count": 0,
            "distance_m": 0.0,
        })
        bucket["count"] += 1
        bucket["distance_m"] += float(activity.get("distance") or 0)

    rows = []
    for session in summarize_sessions(activities):
        bucket = buckets[session["key"]]
        rows.append({
            "type": (bucket["plural"] if bucket["count"] != 1 else bucket["singular"]).capitalize(),
            "key": session["key"],
            "count": bucket["count"],
            "distance_mi": round(meters_to_miles(bucket["distance_m"]), 2),
            "label": session["label"],
        })
    return rows
