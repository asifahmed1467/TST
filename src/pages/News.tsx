// /news — fun pack-news feed. Anyone can post (name, coins spent, player got, optional picture); everyone sees it.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageMeta } from '@/components/ui/PageMeta';
import { postNews, prepareImage, timeAgo, type NewsPost } from '@/lib/news';
import { LoginGate, PostingAs } from '@/components/ui/LoginGate';
import { useAuthStore } from '@/store/useAuthStore';
import { startNewsPolling, useNewsStore } from '@/store/useNewsStore';

const SPARKS = Array.from({ length: 18 }, (_, i) => i);

function Burst() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
      {SPARKS.map((i) => {
        const a = (i / SPARKS.length) * Math.PI * 2, d = 90 + (i % 3) * 40;
        return (
          <motion.span key={i} className="absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full"
            style={{ background: i % 2 ? 'var(--aura-1)' : 'var(--aura-2)', boxShadow: '0 0 10px currentColor' }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: 0, scale: 0.2 }}
            transition={{ duration: 1.1, ease: 'easeOut' }} />
        );
      })}
    </div>
  );
}

function Card({ post, fresh }: { post: NewsPost; fresh: boolean }) {
  return (
    <motion.article layout
      initial={{ opacity: 0, y: 40, scale: 0.92, rotateX: -12 }} animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
      exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 18 }}
      className="glass relative overflow-hidden" style={{ transformPerspective: 900, ['--c' as string]: 'var(--aura-1)' }}>
      {fresh ? <Burst /> : null}
      {post.image ? (
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-void-2">
          <img src={post.image} alt={`${post.name} with ${post.player}`} loading="lazy" className="h-full w-full object-cover" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-void/80 via-transparent to-transparent" />
        </div>
      ) : null}
      <div className="p-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-aura-2">{timeAgo(post.createdAt)} · {post.coins.toLocaleString('en-US')} coins</p>
        <h3 className="mt-2 font-display text-lg font-bold leading-snug text-text-hi">{post.headline}</h3>
        {post.message ? <p className="mt-2 text-sm text-text-mid">“{post.message}”</p> : null}
      </div>
    </motion.article>
  );
}

export default function News() {
  const posts = useNewsStore((s) => s.posts);
  const add = useNewsStore((s) => s.add);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [image, setImage] = useState('');
  const [freshId, setFreshId] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => startNewsPolling(), []);

  async function pick(f?: File) {
    setError('');
    if (!f) return setImage('');
    try { setImage(await prepareImage(f)); } catch (e) { setError((e as Error).message); setImage(''); if (fileRef.current) fileRef.current.value = ''; }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError('');
    try {
      const post = await postNews({
        name: authUser?.name ?? '', coins: Number(f.get('coins')), player: String(f.get('player')),
        message: String(f.get('message') ?? ''), website: String(f.get('website') ?? ''), image: image || undefined,
      });
      setFreshId(post.id); add(post);
      e.currentTarget.reset(); setImage('');
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }

  const authUser = useAuthStore((st) => st.user), authReady = useAuthStore((st) => st.ready);
  const input = 'glass min-h-11 w-full px-4 text-text-hi placeholder:text-text-mid';
  return (
    <main id="main" className="px-5 pb-24 pt-32 md:px-10">
      <PageMeta title="Pack news" description="Who pulled who? Post your pack luck and see everyone's." path="/news" />
      <div className="mx-auto max-w-6xl">
        <PageHeader eyebrow="Just for fun" title="Pack news" lead="Got a big player? Tell the squad — your name, the coins you spent and who you pulled. Everyone sees it." />
        {!authReady ? null : !authUser ? <LoginGate what="post news" /> : (
        <form onSubmit={submit} className="glass mt-10 grid gap-4 p-5 md:grid-cols-2 md:p-7">
          <PostingAs />
          <label className="block"><span className="mb-1 block text-xs uppercase tracking-wider text-text-mid">Coins spent</span>
            <input name="coins" required type="number" min={0} max={100000000} inputMode="numeric" className={input} placeholder="100" /></label>
          <label className="block"><span className="mb-1 block text-xs uppercase tracking-wider text-text-mid">Player you got</span>
            <input name="player" required maxLength={40} className={input} placeholder="Messi" /></label>
          <label className="block"><span className="mb-1 block text-xs uppercase tracking-wider text-text-mid">Short message (optional)</span>
            <input name="message" maxLength={140} className={input} placeholder="Finally!" /></label>
          <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
          <div className="md:col-span-2">
            <span className="mb-1 block text-xs uppercase tracking-wider text-text-mid">Picture (optional)</span>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void pick(e.target.files?.[0])}
              className="block w-full text-sm text-text-mid file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-xl file:border-0 file:bg-white/10 file:px-4 file:font-display file:text-xs file:font-bold file:uppercase file:text-text-hi" />
            {image ? <img src={image} alt="Your upload preview" className="mt-3 max-h-40 rounded-xl" /> : null}
          </div>
          <div className="flex items-center gap-4 md:col-span-2">
            <button disabled={busy} className="btn-primary min-h-11 px-6 font-display text-sm font-bold uppercase tracking-wider disabled:opacity-60">{busy ? 'Posting…' : 'Post news'}</button>
            <p role="alert" className="text-sm text-aura-3">{error}</p>
          </div>
        </form>
        )}

        <h2 className="sr-only">Latest news</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" style={{ perspective: 1200 }}>
          <AnimatePresence initial={false}>
            {(posts ?? []).map((p) => <Card key={p.id} post={p} fresh={p.id === freshId} />)}
          </AnimatePresence>
        </div>
        {posts && posts.length === 0 ? <p className="mt-10 text-center text-text-mid">No news yet — be the first to post a pull!</p> : null}
        {posts === null ? <p className="mt-10 text-center text-text-mid" aria-busy>Loading…</p> : null}
      </div>
    </main>
  );
}
