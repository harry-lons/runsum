"""Calendar-week activity counts for the dashboard KPI."""

from __future__ import annotations

import sys
import unittest
from datetime import date
from pathlib import Path

API_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(API_ROOT))

from mock.strava_mock import calendar_week_activity


class CalendarWeekTests(unittest.TestCase):
    def test_tuesday_counts_monday_and_tuesday_only(self):
        tuesday = date(2026, 12, 22)  # Tuesday
        activities = [
            {"start_date_local": "2026-12-21T07:00:00Z"},  # Monday
            {"start_date_local": "2026-12-20T07:00:00Z"},  # Sunday last week
            {"start_date_local": "2026-12-18T07:00:00Z"},
        ]
        active, elapsed = calendar_week_activity(activities, today=tuesday)
        self.assertEqual(elapsed, 2)
        self.assertEqual(active, 1)

    def test_two_sessions_same_day_count_once(self):
        tuesday = date(2026, 12, 22)
        activities = [
            {"start_date_local": "2026-12-22T07:00:00Z"},
            {"start_date_local": "2026-12-22T18:00:00Z"},
        ]
        active, elapsed = calendar_week_activity(activities, today=tuesday)
        self.assertEqual((active, elapsed), (1, 2))


if __name__ == "__main__":
    unittest.main()
