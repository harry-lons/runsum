"""Session-count labels for Strava sport types."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

API_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(API_ROOT))

from sport_sessions import format_session_count, session_group, summarize_sessions


class SportSessionTests(unittest.TestCase):
    def test_groups_related_strava_types(self):
        self.assertEqual(session_group("TrailRun")[0], "run")
        self.assertEqual(session_group("MountainBikeRide")[0], "ride")
        self.assertEqual(session_group("WeightTraining"), ("lift", "lift", "lifts"))
        self.assertEqual(
            session_group("Volleyball"),
            ("volleyball", "Volleyball session", "Volleyball sessions"),
        )

    def test_unknown_sport_falls_back_to_named_session(self):
        key, singular, plural = session_group("RockClimbing")
        self.assertEqual(key, "other:RockClimbing")
        self.assertEqual(singular, "Rock Climbing session")
        self.assertEqual(plural, "Rock Climbing sessions")

    def test_summarize_uses_session_nouns_and_omits_zeros(self):
        activities = [
            {"sport_type": "Run"},
            {"sport_type": "TrailRun"},
            {"sport_type": "Run"},
            {"sport_type": "Run"},
            {"sport_type": "Ride"},
            {"sport_type": "GravelRide"},
            {"type": "WeightTraining"},
            {"sport_type": "Volleyball"},
            {"sport_type": "Volleyball"},
        ]
        sessions = summarize_sessions(activities)
        labels = [row["label"] for row in sessions]
        self.assertEqual(
            labels,
            ["4 runs", "2 rides", "1 lift", "2 Volleyball sessions"],
        )
        self.assertEqual(format_session_count(1, "run", "runs"), "1 run")


if __name__ == "__main__":
    unittest.main()
