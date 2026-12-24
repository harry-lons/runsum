function getCookie(name) {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop().split(';').shift();
}

const API_BASE_URL = process.env.REACT_APP_BACKEND_URL || '';

export async function fetchDashboard(days) {
  const csrfToken = getCookie('csrf_access_token');
  const response = await fetch(`${API_BASE_URL}/api/dashboard?days=${days}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-TOKEN': csrfToken,
    },
    credentials: 'include',
  });

  if (!response.ok) {
    let message = `Dashboard request failed (${response.status})`;
    const text = await response.text();
    if (text) {
      try {
        const body = JSON.parse(text);
        if (body?.error) message = body.error;
      } catch (err) {
        message = text;
      }
    }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return response.json();
}

export async function mockLogin() {
  const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ code: 'mock' }),
  });
  if (!response.ok) {
    throw new Error('Mock login failed — is STRAVA_MOCK enabled on the API?');
  }
  return response.json();
}

export async function fetchActivity(activityId) {
  const csrfToken = getCookie('csrf_access_token');
  const response = await fetch(`${API_BASE_URL}/api/activities/${activityId}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-TOKEN': csrfToken,
    },
    credentials: 'include',
  });
  if (!response.ok) {
    let message = response.status === 404 ? 'Activity not found' : `Activity request failed (${response.status})`;
    const text = await response.text();
    if (text) {
      try {
        const body = JSON.parse(text);
        if (body?.error) message = body.error;
      } catch (parseErr) {
        message = text;
      }
    }
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }
  return response.json();
}
