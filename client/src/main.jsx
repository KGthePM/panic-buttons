import { createRoot } from 'react-dom/client';
// Fonts are bundled, so the game works on a home network with no internet.
import '@fontsource/lilita-one/400.css';
import '@fontsource/rubik/500.css';
import '@fontsource/rubik/700.css';
import './pack.css';
import './hotwire/hotwire.css';
import './sewer/sewer.css';
import './dontmove/dontmove.css';
import './mayday/mayday.css';
import './rocket/rocket.css';
import './highmoon/highmoon.css';
import './ugga/ugga.css';
import './ufo/ufo.css';
import './customs/customs.css';
import './crater/crater.css';
import './total/figures.css';
import './total/total.css';
import './teams/teams.css';
import TvApp from './tv/TvApp.jsx';
import PhoneApp from './play/PhoneApp.jsx';

// /tv is the TV, /play is a phone. The bare address picks for you, so typing it
// into a phone works without the QR code.
const path = window.location.pathname;
const handheld = window.matchMedia('(pointer: coarse)').matches && Math.min(window.screen.width, window.screen.height) < 600;
const isTv = path.startsWith('/tv') || (!path.startsWith('/play') && !handheld);

createRoot(document.getElementById('root')).render(isTv ? <TvApp /> : <PhoneApp />);
