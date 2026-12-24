import Button from '@mui/material/Button';
import StravaButtonIcon from './std/StravaButtonIcon.svg';
import { Link, useNavigate } from 'react-router-dom';
import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../AuthContext';
import { mockLogin } from './dashboard/dashboardApi';

const API_BASE_URL = process.env.REACT_APP_BACKEND_URL || '';

function Home(props) {
    const CLIENT_ID = process.env.REACT_APP_CLIENT_ID;
    const CALLBACK_DOMAIN = process.env.REACT_APP_CALLBACK_DOMAIN;
    const [demoError, setDemoError] = useState(null);
    const [demoLoading, setDemoLoading] = useState(false);
    const [mockEnabled, setMockEnabled] = useState(false);
    const auth = useContext(AuthContext);
    const navigate = useNavigate();

    const oauthReady = Boolean(CLIENT_ID && CALLBACK_DOMAIN);
    let to = oauthReady
        ? "https://www.strava.com/oauth/authorize?client_id=" + CLIENT_ID + "&redirect_uri=" + CALLBACK_DOMAIN + "/landing&response_type=code&scope=activity:read_all"
        : "/";

    useEffect(() => {
        let cancelled = false;
        fetch(`${API_BASE_URL}/api/health`)
            .then((response) => response.json())
            .then((data) => {
                if (!cancelled) setMockEnabled(Boolean(data.mock));
            })
            .catch(() => {
                if (!cancelled) setMockEnabled(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const handleDemo = async () => {
        setDemoError(null);
        setDemoLoading(true);
        try {
            const data = await mockLogin();
            if (auth?.setIsAuthenticated) {
                auth.setIsAuthenticated(true);
                auth.setFirstName(data.first_name || 'Alex');
            }
            navigate('/dashboard');
        } catch (err) {
            setDemoError(err.message || 'Demo unavailable');
        } finally {
            setDemoLoading(false);
        }
    };

    return (
        <div className='home-page'>
            {oauthReady ? (
                <Button component={Link} to={to}>
                    <img src={StravaButtonIcon} alt="Connect with Strava" />
                </Button>
            ) : (
                <p className="home-demo-error">Strava login is not configured.</p>
            )}
            {mockEnabled ? (
                <button
                    type="button"
                    className="home-demo"
                    onClick={handleDemo}
                    disabled={demoLoading}
                >
                    {demoLoading ? 'Opening demo…' : 'Preview dashboard (demo data)'}
                </button>
            ) : null}
            {demoError ? <p className="home-demo-error">{demoError}</p> : null}
            <a href='/about'>What is this?</a>
        </div>
    );
}

export default Home;
