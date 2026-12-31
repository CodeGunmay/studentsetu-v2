import { Navigate, Route, Routes } from 'react-router-dom';
import App from './App';
import { AppProvider } from './context/AppContext';
import SiteLayout from './pages/SiteLayout';
import Landing from './pages/Landing';
import HowItWorks from './pages/HowItWorks';
import Safety from './pages/Safety';
import About from './pages/About';

// The phone app build (Capacitor, milestone 3) sets VITE_APP_ONLY=true and opens straight into the app.
const APP_ONLY = import.meta.env.VITE_APP_ONLY === 'true';

// the app keeps its own screen navigation; the website only gives it the /app address
function AppRoute() {
  return (
    <AppProvider>
      <App />
    </AppProvider>
  );
}

export default function Site() {
  if (APP_ONLY) {
    return (
      <Routes>
        <Route path="*" element={<AppRoute />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/how-it-works" element={<HowItWorks />} />
        <Route path="/safety" element={<Safety />} />
        <Route path="/about" element={<About />} />
      </Route>
      <Route path="/app/*" element={<AppRoute />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
