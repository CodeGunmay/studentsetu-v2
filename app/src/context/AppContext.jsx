import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api, { addUnauthorizedHandler } from '../api';
import { POLL_MS } from '../api/env.js';
import { useOnActive, usePolling } from '../lib/hooks';

const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

/**
 * The tab order. Team Up is only in it when the feature is enabled, so a
 * deployment with VITE_FEATURE_TEAMUP off has no fifth tab to highlight — and no
 * screen that could ask for it.
 */
export const TABS = api.TEAMS_ENABLED
  ? ['home', 'items', 'skills', 'teams', 'activity']
  : ['home', 'items', 'skills', 'activity'];

/** Screens where somebody else's answer matters within seconds, not on reload. */
const LIVE_SCREENS = ['activity', 'skills', 'team'];

let toastSeq = 0;

/**
 * Holds the session, the theme, the toast queue, the screen stack and a
 * `version` counter that every screen listens to (so data stays in sync).
 */
export function AppProvider({ children }) {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState(null);
  const [stack, setStack] = useState([{ name: 'splash', params: {} }]);
  const [anim, setAnim] = useState({ key: 0, dir: 'fade' });
  const [version, setVersion] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [theme, setThemeState] = useState(() => localStorage.getItem('setu.theme') || 'system');
  const [systemDark, setSystemDark] = useState(() =>
    typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false
  );
  const toastTimers = useRef(new Map());
  const sheetStack = useRef([]); // closers of open sheets, last one on top
  const backRef = useRef(null); // latest goBack, for the popstate listener

  const bump = useCallback(() => setVersion((v) => v + 1), []);

  /* a local mutation in this tab refreshes every open screen */
  useEffect(() => api.subscribe(bump), [bump]);

  /* ...and a change made by someone else still has to reach us: there is no
     push channel on this API, so re-read on focus and, while a live screen is
     open, on a modest interval. Both just re-run the screens' own api calls. */
  const refreshAll = useCallback(() => {
    bump();
    if (user) api.getMe().then(setUser).catch(() => {});
  }, [bump, user]);

  useOnActive(refreshAll, { enabled: !!user });

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e) => setSystemDark(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const isDark = theme === 'dark' || (theme === 'system' && systemDark);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  }, [isDark]);

  const setTheme = useCallback((next) => {
    setThemeState(next);
    localStorage.setItem('setu.theme', next);
  }, []);

  /* restore a previous session */
  useEffect(() => {
    let alive = true;
    api
      .getMe()
      .then((u) => {
        if (!alive) return;
        setUser(u);
        setStack([{ name: 'home', params: {} }]);
      })
      .catch(() => {
        if (!alive) return;
        // a dead token at boot is a 401, and the handler above has already put the
        // sign-in form up; only a network/5xx failure means "show the intro instead"
        setStack((prev) => (prev.length === 1 && prev[0].name === 'login' ? prev : [{ name: 'splash', params: {} }]));
      })
      .finally(() => alive && setBooting(false));
    return () => {
      alive = false;
    };
  }, []);

  /* the Activity badge */
  useEffect(() => {
    if (!user) {
      setPendingCount(0);
      return;
    }
    let alive = true;
    api
      .getPendingCount()
      .then((r) => alive && setPendingCount(r.count))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user, version]);

  const dismissToast = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
    const timer = toastTimers.current.get(id);
    if (timer) clearTimeout(timer);
    toastTimers.current.delete(id);
  }, []);

  const toast = useCallback(
    (message, type = 'info', opts = {}) => {
      const id = ++toastSeq;
      const item = { id, message, type, ...opts };
      toastTimers.current.forEach((timer) => clearTimeout(timer));
      toastTimers.current.clear();
      setToasts([item]);
      const timer = setTimeout(() => dismissToast(id), opts.duration ?? 3200);
      toastTimers.current.set(id, timer);
      return id;
    },
    [dismissToast]
  );

  /* navigation ---------------------------------------------------------- */
  const current = stack[stack.length - 1];

  // while a live screen is on top, keep re-reading it; the interval is cleared
  // the moment the screen changes or the component unmounts
  usePolling(refreshAll, POLL_MS, { enabled: !!user && LIVE_SCREENS.includes(current.name) });

  const push = useCallback((name, params = {}) => {
    setAnim({ key: ++toastSeq, dir: 'push' });
    setStack((s) => [...s, { name, params }]);
  }, []);

  const pop = useCallback(() => {
    setAnim({ key: ++toastSeq, dir: 'pop' });
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  }, []);

  const replaceTop = useCallback((name, params = {}) => {
    setAnim({ key: ++toastSeq, dir: 'push' });
    setStack((s) => [...s.slice(0, -1), { name, params }]);
  }, []);

  const goTab = useCallback((name, params = {}) => {
    setAnim({ key: ++toastSeq, dir: 'fade' });
    setStack([{ name, params }]);
  }, []);

  // BottomSheet registers its closer here while it is open, so back can close
  // the top sheet first instead of popping the screen underneath it.
  const registerSheet = useCallback((close) => {
    const entry = { close };
    sheetStack.current.push(entry);
    return () => {
      const i = sheetStack.current.lastIndexOf(entry);
      if (i >= 0) sheetStack.current.splice(i, 1);
    };
  }, []);

  /**
   * The one back action. True = handled here (a sheet closed, or one screen
   * popped). False = already on a root tab: nothing to pop, so the caller may
   * exit (browser leaves the app; a native wrapper should exit the app).
   * A later Capacitor/Android back listener calls this same function.
   */
  const goBack = useCallback(() => {
    const entry = sheetStack.current.pop();
    if (entry) {
      entry.close();
      return true;
    }
    if (stack.length > 1) {
      pop();
      return true;
    }
    return false;
  }, [pop, stack]);
  backRef.current = goBack;

  /* Browser back: one sentinel history entry stands in for the app. A handled
     back re-arms it; an unhandled one (root tab) is left popped so the browser
     can leave — the web version of "back at the root exits". */
  useEffect(() => {
    if (typeof window === 'undefined' || !window.history) return undefined;
    const state = { setuBack: true };
    try {
      window.history.replaceState(state, '');
      window.history.pushState(state, '');
    } catch {
      return undefined;
    }
    const onPop = () => {
      if (backRef.current?.()) {
        try {
          window.history.pushState(state, '');
        } catch {
          /* history unavailable: the in-app back has still happened */
        }
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  /* session ------------------------------------------------------------- */
  const refreshUser = useCallback(() => api.getMe().then(setUser).catch(() => {}), []);

  // A protected route answered 401: the token is dead, so the signed-in person, the
  // cached read of them and every screen stacked on top of that have to go with it.
  // A wrong sign-in code is deliberately NOT this path — the client exempts the
  // auth routes, so that sentence stays on the form where it was earned.
  useEffect(
    () =>
      addUnauthorizedHandler(() => {
        setUser(null);
        setPendingCount(0);
        setStack([{ name: 'login', params: {} }]);
        setAnim({ key: ++toastSeq, dir: 'fade' });
      }),
    []
  );

  const signIn = useCallback(async (result) => {
    toastTimers.current.forEach((timer) => clearTimeout(timer));
    toastTimers.current.clear();
    setToasts([]);
    setUser(result.user ?? (await api.getMe()));
    setStack([{ name: 'home', params: {} }]);
    setAnim({ key: ++toastSeq, dir: 'fade' });
  }, []);

  const signOut = useCallback(async () => {
    await api.logout();
    setUser(null);
    setStack([{ name: 'login', params: {} }]);
    setAnim({ key: ++toastSeq, dir: 'fade' });
  }, []);

  const value = useMemo(
    () => ({
      booting,
      user,
      setUser,
      signIn,
      signOut,
      refreshUser,
      stack,
      current,
      push,
      pop,
      goBack,
      registerSheet,
      replaceTop,
      goTab,
      anim,
      version,
      refreshAll,
      toasts,
      toast,
      dismissToast,
      pendingCount,
      theme,
      setTheme,
      isDark,
      canGoBack: stack.length > 1,
    }),
    [
      booting,
      user,
      signIn,
      signOut,
      refreshUser,
      stack,
      current,
      push,
      pop,
      goBack,
      registerSheet,
      replaceTop,
      goTab,
      anim,
      version,
      refreshAll,
      toasts,
      toast,
      dismissToast,
      pendingCount,
      theme,
      setTheme,
      isDark,
    ]
  );

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
