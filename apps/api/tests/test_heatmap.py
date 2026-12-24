from __future__ import annotations

import sys
import unittest
from datetime import date, timedelta
from pathlib import Path

API_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(API_ROOT))

from dashboard import activity_local_date, build_heatmap
from mock.client import fetch_fixture_activities
from sport_sessions import session_icon_label


class HeatmapSportTests(unittest.TestCase):
    def test_icon_labels_are_short_sport_names(self):
        self.assertEqual(session_icon_label("run", "run"), "Run")
        self.assertEqual(session_icon_label("volleyball", "Volleyball session"), "Volleyball")
        self.assertEqual(session_icon_label("other:RockClimbing", "Rock Climbing session"), "Rock Climbing")

    def test_same_sport_twice_shows_one_icon(self):
        today = date(2026, 12, 22)
        activities = [
            {
                "sport_type": "Run",
                "moving_time": 1800,
                "distance": 5000,
                "start_date_local": "2026-12-22T07:00:00Z",
            },
            {
                "sport_type": "TrailRun",
                "moving_time": 2400,
                "distance": 8000,
                "start_date_local": "2026-12-22T17:00:00Z",
            },
        ]
        cells = build_heatmap(activities, window_days=1, today=today)
        self.assertEqual(len(cells), 1)
        self.assertEqual([sport["key"] for sport in cells[0]["sports"]], ["run"])
        self.assertEqual(cells[0]["sports"][0]["moving_s"], 4200)

    def test_more_than_three_sports_keeps_top_three_by_time(self):
        today = date(2026, 12, 22)
        activities = [
            {
                "sport_type": "Walk",
                "moving_time": 600,
                "distance": 1000,
                "start_date_local": "2026-12-22T06:00:00Z",
            },
            {
                "sport_type": "Run",
                "moving_time": 3600,
                "distance": 10000,
                "start_date_local": "2026-12-22T07:00:00Z",
            },
            {
                "sport_type": "WeightTraining",
                "moving_time": 2400,
                "distance": 0,
                "start_date_local": "2026-12-22T12:00:00Z",
            },
            {
                "sport_type": "Volleyball",
                "moving_time": 1800,
                "distance": 0,
                "start_date_local": "2026-12-22T18:00:00Z",
            },
        ]
        cells = build_heatmap(activities, window_days=1, today=today)
        self.assertEqual(
            [sport["key"] for sport in cells[0]["sports"]],
            ["run", "lift", "volleyball"],
        )
        self.assertEqual(
            [sport["label"] for sport in cells[0]["sports"]],
            ["Run", "Lift", "Volleyball"],
        )

    def test_fixture_busy_day_shows_top_three_sports(self):
        activities = fetch_fixture_activities(0, 2_000_000_000, page=1)
        today = max(activity_local_date(activity) for activity in activities)
        cells = {
            cell["date"]: cell
            for cell in build_heatmap(activities, window_days=28, today=today)
        }
        busy = cells[(today - timedelta(days=10)).isoformat()]
        self.assertEqual([sport["key"] for sport in busy["sports"]], ["run", "ride", "lift"])
        mixed = cells[(today - timedelta(days=1)).isoformat()]
        self.assertEqual({sport["key"] for sport in mixed["sports"]}, {"lift", "run"})

    def test_rest_day_has_no_sports(self):
        today = date(2026, 12, 22)
        cells = build_heatmap([], window_days=2, today=today)
        self.assertEqual(len(cells), 2)
        self.assertEqual(cells[0]["sports"], [])
        self.assertEqual(cells[1]["sports"], [])


if __name__ == "__main__":
    unittest.main()
