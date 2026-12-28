import { useEffect, useState } from 'react';
import { appMode } from './mode';
import { useAuth } from './auth/AuthContext';
import { flushQueue, queueSize } from '@/friendly/offline';

/** Sends queued friendly matches whenever the phone gets internet again, and shows a small offline strip. */
export function OfflineSync() {
  const { session } = useAuth();
  const [online, setOnline] = useState(typeof navigator === 'undefined' || navigator.onLine);
  const [waiting, setWaiting] = useState(queueSize());
  const uid = session?.user.id;

  useEffect(() => {
    if (!appMode) return;
    const sync = () => { if (uid && navigator.onLine) void flushQueue(uid).then(() => setWaiting(queueSize())); };
    const on = () => { setOnline(true); sync(); };
    const off = () => setOnline(false);
    const q = () => setWaiting(queueSize());
    window.addEventListener('online', on); window.addEventListener('offline', off); window.addEventListener('tst-queue', q);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); window.removeEventListener('tst-queue', q); document.removeEventListener('visibilitychange', sync); };
  }, [uid]);

  if (!appMode || (online && !waiting)) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[250] bg-amber-500 px-4 py-1 pt-[max(0.25rem,env(safe-area-inset-top))] text-center text-xs font-bold text-black">
      {online ? `Sending ${waiting} saved match${waiting > 1 ? 'es' : ''}…` : `Offline — showing saved data${waiting ? `, ${waiting} match${waiting > 1 ? 'es' : ''} waiting to send` : ''}`}
    </div>
  );
}
