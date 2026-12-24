import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';

beforeEach(() => {
  global.fetch = jest.fn((url) => {
    if (String(url).includes('/api/health')) {
      return Promise.resolve({
        ok: true,
        json: async () => ({ status: 'ok', mock: true }),
      });
    }
    return Promise.resolve({
      ok: false,
      status: 401,
      json: async () => ({ error: 'unauthorized' }),
    });
  });
});

test('renders Strava connect on home', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>
  );
  const connect = screen.queryByAltText(/connect with strava/i);
  if (connect) {
    expect(connect.closest('a')).toHaveAttribute(
      'href',
      expect.stringContaining('/landing')
    );
  } else {
    expect(screen.getByText(/strava login is not configured/i)).toBeInTheDocument();
  }
  await waitFor(() => {
    expect(screen.getByText(/preview dashboard/i)).toBeInTheDocument();
  });
});

test('hides demo login when the API is not in mock mode', async () => {
  global.fetch = jest.fn((url) => {
    if (String(url).includes('/api/health')) {
      return Promise.resolve({
        ok: true,
        json: async () => ({ status: 'ok', mock: false }),
      });
    }
    return Promise.resolve({
      ok: false,
      status: 401,
      json: async () => ({ error: 'unauthorized' }),
    });
  });

  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>
  );

  await waitFor(() => {
    expect(global.fetch).toHaveBeenCalled();
  });
  expect(screen.queryByText(/preview dashboard/i)).not.toBeInTheDocument();
});
