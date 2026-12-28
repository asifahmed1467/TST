import { useCallback, useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import { Lightbox } from '@/components/ui/Lightbox';
import { memoryPhotos } from '@/memories/photos';
import { club } from '@/config/club.config';
import { appMode } from '@/app/mode';
import { useAuth } from '@/app/auth/AuthContext';
import { deleteMemory, listUploaded, uploadMemory, type UploadedMemory } from '@/memories/api';

export default function Memories() {
  const [open, setOpen] = useState<number | null>(null);
  const { profile, session } = useAuth();
  const canUse = appMode && !!profile && profile.role !== 'pending' && !!session;
  const [mine, setMine] = useState<UploadedMemory[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [caption, setCaption] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const userId = session?.user.id;
  const refresh = useCallback(() => { if (canUse) listUploaded().then(setMine).catch(() => setMsg({ ok: false, text: 'Could not load the new photos. Check your connection.' })); }, [canUse]);
  useEffect(() => { refresh(); }, [refresh]);
  const onPick = async (f: File | undefined) => {
    if (!f || !userId) return;
    setBusy(true); setMsg(null);
    try { await uploadMemory(f, userId, caption); setCaption(''); setMsg({ ok: true, text: 'Photo added. Thank you!' }); refresh(); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : 'Upload failed. Try again.' }); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  };
  const remove = async (m: UploadedMemory) => {
    if (!window.confirm('Delete this photo?')) return;
    try { await deleteMemory(m); setOpen(null); refresh(); } catch { setMsg({ ok: false, text: 'Could not delete. Try again.' }); }
  };
  const photos = [...mine, ...memoryPhotos];
  const canDelete = (p: (typeof photos)[number]) => 'uploadedBy' in p && (p.uploadedBy === userId || profile?.role === 'admin');
  return (
    <main id="main" className="relative min-h-[100dvh] overflow-x-clip px-5 pb-28 pt-28 md:px-10 md:pt-36">
      <Helmet><title>{`Memories — ${club.name}`}</title></Helmet>
      <p className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--aura-2)]">Memories</p>
      <h1 className="mt-2 font-display text-4xl font-black uppercase leading-none text-text-hi md:text-6xl">Squad gallery</h1>
      <p className="mt-3 max-w-xl text-base text-text-mid">Match days, late walks and the people behind the shirt. Tap a photo to see it full screen, swipe to move on.</p>
      {canUse && (
        <div className="mt-6 max-w-xl rounded-2xl border border-white/15 bg-white/5 p-4">
          <label htmlFor="mem-cap" className="font-mono text-xs uppercase tracking-[0.2em] text-text-mid">Caption (optional)</label>
          <input id="mem-cap" value={caption} maxLength={140} onChange={(e) => setCaption(e.target.value)} placeholder="Match day at the park" className="mt-2 min-h-12 w-full rounded-xl border border-white/15 bg-black/30 px-4 text-text-hi" />
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void onPick(e.target.files?.[0])} />
          <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-white/15 px-6 font-display text-sm font-bold uppercase tracking-[0.14em] text-white active:scale-95 disabled:opacity-60">
            {busy ? 'Uploading…' : '＋ Add a photo'}
          </button>
          {msg && <p role="status" className={`mt-3 text-sm ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{msg.text}</p>}
        </div>
      )}
      <ul className="mt-8 columns-2 gap-3 md:columns-3 md:gap-5" style={{ perspective: 1000 }}>
        {photos.map((p, i) => (
          <motion.li
            key={p.id} className="mb-3 break-inside-avoid md:mb-5"
            initial={{ opacity: 0, y: 36, rotateX: 14, scale: 0.94 }} whileInView={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.6, delay: (i % 2) * 0.08, ease: [0.22, 1, 0.36, 1] }}
          >
            <button type="button" onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1}`} className="block w-full overflow-hidden rounded-2xl border border-white/15 shadow-[0_0_24px_rgba(124,58,237,0.22)] active:scale-[0.98]">
              <img src={p.src} alt={p.alt} loading="lazy" decoding="async" width={p.width} height={p.height} className="h-auto w-full" />
            </button>
            {canDelete(p) && (
              <button type="button" onClick={() => remove(p as UploadedMemory)} className="mt-1 min-h-10 w-full rounded-xl text-xs uppercase tracking-[0.18em] text-rose-300 active:scale-95">Delete my photo</button>
            )}
          </motion.li>
        ))}
      </ul>
      <Lightbox photos={photos} index={open} onClose={() => setOpen(null)} onChange={setOpen} />
    </main>
  );
}
