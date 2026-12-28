import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

/** Shown while the browser reports no connection. Writes are not queued. */
export default function OfflineBanner() {
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);

  useEffect(() => {
    const off = () => setOffline(true);
    const on = () => setOffline(false);
    window.addEventListener('offline', off);
    window.addEventListener('online', on);
    return () => {
      window.removeEventListener('offline', off);
      window.removeEventListener('online', on);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className="shrink-0 border-b border-amber-200 bg-amber-100 px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-center text-[12.5px] font-bold text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-200"
    >
      <span className="inline-flex items-center gap-1.5">
        <WifiOff size={14} /> No internet connection
      </span>
    </div>
  );
}
