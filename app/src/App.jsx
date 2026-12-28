import { useEffect, useState } from 'react';
import { useApp } from './context/AppContext';
import api from './api';
import BottomNav from './ui/BottomNav';
import OfflineBanner from './ui/OfflineBanner';
import ToastHost from './ui/ToastHost';

import Splash from './screens/auth/Splash';
import Onboarding from './screens/auth/Onboarding';
import Login from './screens/auth/Login';
import Register from './screens/auth/Register';
import Verify from './screens/auth/Verify';
import Home from './screens/Home';
import Items from './screens/Items';
import ItemDetail from './screens/ItemDetail';
import ListItem from './screens/ListItem';
import Skills from './screens/Skills';
import Activity from './screens/Activity';
import Profile from './screens/Profile';
import Teams from './screens/Teams';
import TeamDetail from './screens/TeamDetail';
import PostTeam from './screens/PostTeam';
import Legal from './screens/Legal';
import Help from './screens/Help';

const SCREENS = {
  splash: Splash,
  onboarding: Onboarding,
  login: Login,
  register: Register,
  verify: Verify,
  home: Home,
  items: Items,
  item: ItemDetail,
  listItem: ListItem,
  skills: Skills,
  activity: Activity,
  profile: Profile,
  teams: Teams,
  team: TeamDetail,
  postTeam: PostTeam,
  legal: Legal,
  help: Help,
};

const AUTH_SCREENS = ['splash', 'onboarding', 'login', 'register', 'verify'];

// form screens: the bottom bar steps aside so it can never cover the form
const FORM_SCREENS = ['listItem', 'postTeam'];

export default function App() {
  const { current, anim, user, toasts, dismissToast } = useApp();
  const name = SCREENS[current.name] ? current.name : 'home';
  const Screen = SCREENS[name];
  const isAuth = AUTH_SCREENS.includes(name);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  // keyboard up = the visual viewport shrank; a focused field scrolls into view
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const scrollFocusedIn = () => {
      const el = document.activeElement;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName || '')) {
        try {
          el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
        } catch {
          /* a browser without it still focuses the field natively */
        }
      }
    };
    const onResize = () => {
      const vv = window.visualViewport;
      setKeyboardOpen(!!vv && window.innerHeight - vv.height > 120);
      scrollFocusedIn();
    };
    const onFocusIn = (e) => {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) {
        setTimeout(scrollFocusedIn, 350);
      }
    };
    window.addEventListener('focusin', onFocusIn);
    window.visualViewport?.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('focusin', onFocusIn);
      window.visualViewport?.removeEventListener('resize', onResize);
    };
  }, []);

  const showNav = !isAuth && !!user && !FORM_SCREENS.includes(name) && !keyboardOpen;

  const animClass =
    anim.dir === 'push' ? 'animate-slide-in' : anim.dir === 'pop' ? 'animate-slide-in-left' : 'animate-fade-up';

  return (
    <div className="flex min-h-dvh w-full justify-center bg-slate-200 dark:bg-slate-950">
      <div
        id="device"
        className="app-shell relative flex w-full max-w-[480px] flex-col overflow-hidden bg-canvas dark:bg-slate-950"
      >
        <OfflineBanner />

        <div className="relative min-h-0 flex-1">
          <main className={`relative h-full ${animClass}`} key={`${name}-${anim.key}`}>
            <Screen {...current.params} />
          </main>
        </div>

        {api.USE_MOCK && showNav && (
          <div className="pointer-events-none relative z-30 flex justify-center pb-1 pt-1.5" aria-label="Demo data">
            <p className="rounded-full bg-slate-900/70 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white backdrop-blur">
              Demo · sample data
            </p>
          </div>
        )}

        {showNav && <BottomNav />}

        {/* sheets and toasts mount inside the app column, not the page */}
        <div id="overlay-layer" className="pointer-events-none absolute inset-0 z-50" />

        <ToastHost toasts={toasts} onDismiss={dismissToast} />
      </div>
    </div>
  );
}
