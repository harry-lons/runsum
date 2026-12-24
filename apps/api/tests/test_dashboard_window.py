from __future__ import annotations

import sys
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import Mock, patch

API_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(API_ROOT))

from dashboard import build_dashboard_payload
from strava_api import LiveStravaClient, StravaAPIError


def _activity(**overrides):
    row = {
        "id": 1,
        "name": "Evening run",
        "sport_type": "Run",
        "type": "Run",
        "distance": 5000,
        "moving_time": 1500,
        "total_elevation_gain": 20,
        "start_date": "2026-11-27T03:00:00Z",
        "start_date_local": "2026-11-26T20:00:00Z",
        "utc_offset": -25200,
        "athlete": {"id": 42},
    }
    row.update(overrides)
    return row


class DashboardWindowTests(unittest.TestCase):
    def test_local_window_matches_calendar_for_phoenix_evening(self):
        activities = [
            _activity(),
            _activity(
                id=2,
                name="Next morning",
                start_date="2026-11-27T16:00:00Z",
                start_date_local="2026-11-27T09:00:00Z",
            ),
        ]
        payload = build_dashboard_payload(activities, window_days=28, today=date(2026, 12, 24))
        self.assertEqual(payload["summary"]["activity_count"], 1)
        self.assertEqual(payload["summary"]["active_days"], 1)
        self.assertEqual(payload["recent"][0]["id"], 2)
        self.assertEqual(payload["heatmap"][0]["date"], "2026-11-27")
        self.assertEqual(sum(cell["count"] for cell in payload["heatmap"]), 1)

    def test_sunday_evening_stays_in_local_week(self):
        activities = [
            _activity(
                start_date="2026-12-21T03:30:00Z",
                start_date_local="2026-12-20T20:30:00Z",
            )
        ]
        payload = build_dashboard_payload(activities, window_days=28, today=date(2026, 12, 24))
        weeks = {row["week_start"]: row["activities"] for row in payload["weekly"]}
        self.assertEqual(weeks.get("2026-12-14"), 1)
        self.assertNotEqual(weeks.get("2026-12-21"), 1)

    def test_slow_run_highlight_does_not_need_formatted_pace(self):
        activities = [
            _activity(
                distance=4000,
                moving_time=9000,
                start_date="2026-12-20T16:00:00Z",
                start_date_local="2026-12-20T09:00:00Z",
            )
        ]
        payload = build_dashboard_payload(activities, window_days=28, today=date(2026, 12, 24))
        fastest = next(row for row in payload["highlights"] if row["kind"] == "pace")
        self.assertEqual(fastest["distance_m"], 4000)
        self.assertNotIn("value", fastest)

    def test_majority_offset_sets_today(self):
        activities = [
            _activity(utc_offset=-25200),
            _activity(id=2, utc_offset=-25200, start_date_local="2026-12-20T09:00:00Z"),
            _activity(id=3, utc_offset=32400, start_date="2026-12-24T01:00:00Z"),
        ]
        payload = build_dashboard_payload(activities, window_days=7, today=None)
        self.assertEqual(len(payload["heatmap"]), 7)


class LiveStravaClientTests(unittest.TestCase):
    def test_http_error_raises_instead_of_empty_list(self):
        client = LiveStravaClient("id", "secret")
        response = Mock(ok=False, status_code=401)
        with patch("strava_api.requests.get", return_value=response):
            with self.assertRaises(StravaAPIError) as raised:
                client.fetch_activities({"access_token": "token"}, 0, 1, 1)
        self.assertEqual(raised.exception.status_code, 401)


if __name__ == "__main__":
    unittest.main()
