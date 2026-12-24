from __future__ import annotations

import logging
import os
from datetime import datetime
from typing import Any

import requests
from stravalib import Client

logger = logging.getLogger(__name__)


class StravaAPIError(Exception):
    def __init__(self, message: str, status_code: int | None = None):
        super().__init__(message)
        self.status_code = status_code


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

    def _get(self, url: str, access_token: str) -> Any:
        try:
            response = requests.get(
                url,
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {access_token}",
                },
                timeout=20,
            )
        except requests.RequestException as exc:
            logger.exception("Strava request failed")
            raise StravaAPIError("Strava request failed") from exc

        if not response.ok:
            logger.warning("Strava HTTP %s", response.status_code)
            raise StravaAPIError("Strava request failed", status_code=response.status_code)
        return response.json()

    def fetch_activities(self, athlete: dict, after_epoch, before_epoch, page) -> list[dict]:
        url = (
            "https://www.strava.com/api/v3/athlete/activities"
            f"?after={after_epoch}&before={before_epoch}&page={page}&per_page=200"
        )
        payload = self._get(url, athlete["access_token"])
        if not isinstance(payload, list):
            raise StravaAPIError("Strava activities response was not a list")
        return payload

    def fetch_activity(self, athlete: dict, activity_id: int) -> dict:
        url = f"https://www.strava.com/api/v3/activities/{int(activity_id)}"
        payload = self._get(url, athlete["access_token"])
        if not isinstance(payload, dict):
            raise StravaAPIError("Strava activity response was not an object")
        return payload

    def fetch_streams(self, athlete: dict, activity: dict) -> dict | None:
        activity_id = int(activity["id"])
        url = (
            f"https://www.strava.com/api/v3/activities/{activity_id}/streams"
            "?keys=time,distance,heartrate,altitude&key_by_type=true"
        )
        try:
            payload = self._get(url, athlete["access_token"])
        except StravaAPIError as exc:
            if exc.status_code == 404:
                return None
            raise
        if not isinstance(payload, dict):
            raise StravaAPIError("Strava streams response was not an object")
        return payload


def create_strava_client(client_id: str | None, client_secret: str | None):
    if mock_mode_enabled():
        from mock.client import MockStravaClient

        return MockStravaClient()
    return LiveStravaClient(client_id, client_secret)
