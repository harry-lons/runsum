from __future__ import annotations

import os
from datetime import datetime
from typing import Any

import requests
from stravalib import Client

from dashboard import chart_streams_from_strava


def mock_mode_enabled() -> bool:
    return os.getenv("STRAVA_MOCK", "").lower() in ("1", "true", "yes", "on")


class LiveStravaClient:
    is_mock = False

    def __init__(self, client_id: str | None, client_secret: str | None):
        self.client_id = client_id
        self.client_secret = client_secret

    def exchange_code(self, code: str) -> tuple[str, str, datetime]:
        token_response = Client().exchange_code_for_token(
            self.client_id, self.client_secret, code=code
        )
        if "access_token" not in token_response or "refresh_token" not in token_response:
            raise ValueError("Strava response missing tokens")
        expires_at = (
            datetime.fromtimestamp(token_response["expires_at"])
            if "expires_at" in token_response
            else None
        )
        return token_response["access_token"], token_response["refresh_token"], expires_at

    def get_athlete(self, access_token: str) -> dict[str, Any]:
        athlete = Client(access_token=access_token).get_athlete()
        return {
            "id": athlete.id,
            "firstname": athlete.firstname,
            "lastname": athlete.lastname,
        }

    def refresh_token(self, refresh_token: str) -> tuple[str, datetime]:
        token_response = Client().refresh_access_token(
            self.client_id, self.client_secret, refresh_token
        )
        return (
            token_response["access_token"],
            datetime.fromtimestamp(token_response["expires_at"]),
        )

    def fetch_activities(self, athlete: dict, after_epoch, before_epoch, page) -> list[dict]:
        url = (
            "https://www.strava.com/api/v3/athlete/activities"
            f"?after={after_epoch}&before={before_epoch}&page={page}&per_page=200"
        )
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {athlete['access_token']}",
        }
        try:
            response = requests.get(url, headers=headers, timeout=20)
            if not response.ok:
                return []
            return response.json()
        except Exception:
            return []

    def fetch_activity(self, athlete: dict, activity_id: int) -> dict | None:
        url = f"https://www.strava.com/api/v3/activities/{int(activity_id)}"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {athlete['access_token']}",
        }
        try:
            response = requests.get(url, headers=headers, timeout=20)
            if not response.ok:
                return None
            return response.json()
        except Exception:
            return None

    def fetch_streams(self, athlete: dict, activity: dict) -> dict[str, list] | None:
        activity_id = int(activity["id"])
        url = (
            f"https://www.strava.com/api/v3/activities/{activity_id}/streams"
            "?keys=time,distance,heartrate,altitude&key_by_type=true"
        )
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {athlete['access_token']}",
        }
        try:
            response = requests.get(url, headers=headers, timeout=20)
            if not response.ok:
                return None
            return chart_streams_from_strava(response.json())
        except Exception:
            return None


def create_strava_client(client_id: str | None, client_secret: str | None):
    if mock_mode_enabled():
        from mock.client import MockStravaClient

        return MockStravaClient()
    return LiveStravaClient(client_id, client_secret)
