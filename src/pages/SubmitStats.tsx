// /submit-stats — upload a match screenshot, read it in the browser (OCR), check/fix the numbers, save to Overall.
import { usePlayersVersion } from '@/store/usePlayerEditsStore';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageMeta } from '@/components/ui/PageMeta';
import { getAllPlayers } from '@/data/selectors';
import { topOpponents } from '@/data/clubStats';
import { prepareImage } from '@/lib/news';
import { readScreenshot } from '@/lib/ocr';
import { parseScreen, type Sides } from '@/lib/ocrParse';
import { KIND_LABEL, clubPlayers, postMatch, searchClubs, type ClubHit, type MatchKind, type SubmittedMatch } from '@/lib/stats';
import { LoginGate, PostingAs } from '@/components/ui/LoginGate';
import { useAuthStore } from '@/store/useAuthStore';
import { useSubmittedStore } from '@/store/useSubmittedStore';

const today = () => new Date(Date.now() + 6 * 3600_000).toISOString().slice(0, 10);
const input = 'glass min-h-11 w-full px-4 text-text-hi placeholder:text-text-mid';
const label = 'mb-1 block text-xs uppercase tracking-wider text-text-mid';

export default function SubmitStats() {
  const pv = usePlayersVersion();
  const players = useMemo(() => getAllPlayers().slice().sort((a, b) => a.name.localeCompare(b.name)), [pv]); // eslint-disable-line react-hooks/exhaustive-deps
  const add = useSubmittedStore((s) => s.add);
  const authUser = useAuthStore((s) => s.user), authReady = useAuthStore((s) => s.ready);
  const fileRef = useRef<HTMLInputElement>(null);
  const [slug, setSlug] = useState(() => useAuthStore.getState().user?.playerSlug ?? '');
  const [opponent, setOpponent] = useState('');
  const [own, setOwn] = useState(''); const [opp, setOpp] = useState('');
  const [goals, setGoals] = useState(''); const [assists, setAssists] = useState('');
  const [kind, setKind] = useState<MatchKind>('friendly');
  const [date, setDate] = useState(today());
  const [image, setImage] = useState('');
  const [reading, setReading] = useState<{ pct: number; label: string } | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sides, setSides] = useState<Sides | null>(null);
  const [mySide, setMySide] = useState<'left' | 'right'>('left');
  const [clubQ, setClubQ] = useState('');
  const [clubHits, setClubHits] = useState<ClubHit[]>([]);
  const [club, setClub] = useState<ClubHit | null>(null);
  const [roster, setRoster] = useState<string[]>([]);
  const [rosterBusy, setRosterBusy] = useState(false);
  const [typeOpp, setTypeOpp] = useState(false);
  const [saved, setSaved] = useState<SubmittedMatch | null>(null);

  const isAdmin = authUser?.role === 'admin';
  const locked = !!authUser && !isAdmin;
  const myPlayer = locked ? authUser?.playerSlug ?? '' : '';
  useEffect(() => { if (locked) setSlug(myPlayer); }, [locked, myPlayer]);

  // Step 1: find the opponent's club (all COBEG clubs).
  useEffect(() => {
    const q = clubQ.trim();
    if (q.length < 2) { setClubHits([]); return; }
    const ctl = new AbortController();
    const t = setTimeout(() => { searchClubs(q, ctl.signal).then(setClubHits).catch(() => undefined); }, 250);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [clubQ]);

  // Step 2: once a club is chosen, load only that club's players (cached in our database).
  function chooseClub(v: string) {
    setClubQ(v);
    const hit = clubHits.find((c) => c.name.toLowerCase() === v.trim().toLowerCase());
    if (!hit) { setClub(null); setRoster([]); return; }
    setClub(hit); setRosterBusy(true); setOpponent(''); setTypeOpp(false);
    clubPlayers(hit.id).then(setRoster).catch((e: Error) => { setRoster([]); setTypeOpp(true); setError(e.message); }).finally(() => setRosterBusy(false));
  }

  async function pick(f?: File) {
    setError(''); setNote('');
    if (!f) return setImage('');
    try {
      setImage(await prepareImage(f));
      setReading({ pct: 0, label: 'starting' });
      const { text, header, boxes } = await readScreenshot(f, (pct, l) => setReading({ pct, label: l }));
      const p = parseScreen(header, text, topOpponents.map((o) => o.team), players.map((x) => ({ slug: x.slug, name: x.name, gamertag: x.gamertag })), boxes);
      if (p.own !== undefined) setOwn(String(p.own));
      if (p.opp !== undefined) setOpp(String(p.opp));
      if (p.goals !== undefined) setGoals(String(p.goals));
      if (p.assists !== undefined) setAssists(String(p.assists));
      setSides(p.sides ?? null); setMySide('left');
      if (p.opponent && p.sides?.rightName) setOpponent(p.opponent);
      if (p.player && !slug) setSlug(p.player);
      const found = [p.own !== undefined && 'score', p.goals !== undefined && 'goals', p.assists !== undefined && 'assists', p.opponent && 'opponent', p.player && 'player'].filter(Boolean);
      const warn = p.phase === 'half' ? ' This looks like the HALF-TIME screen. Upload the full-time screen, or fix the score.' : p.sides ? ' Choose which side you were on below.' : '';
      setNote(found.length ? `Read from your screenshot: ${found.join(', ')}. Please check everything below.${warn}` : warn ? warn.trim() : 'Could not read numbers from this screenshot. Type them in below, it only takes a moment.');
    } catch (e) {
      setError((e as Error).message || 'Could not read the screenshot. You can type the numbers in.');
      setNote('');
    } finally { setReading(null); }
  }

  function chooseSide(side: 'left' | 'right') {
    if (!sides) return;
    setMySide(side);
    const mine = side === 'left' ? sides.leftScore : sides.rightScore, other = side === 'left' ? sides.rightScore : sides.leftScore;
    setOwn(String(mine)); setOpp(String(other));
    const name = side === 'left' ? sides.rightName : sides.leftName;
    if (name) setOpponent(name);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const player = players.find((p) => p.slug === slug);
    if (!player) return setError(locked ? 'Your account is not linked to a squad player yet. Ask an admin to link it.' : 'Pick the player first.');
    setBusy(true); setError('');
    try {
      const m = await postMatch({
        slug, player: player.name, opponent, own: own === '' ? NaN : Number(own), opp: opp === '' ? NaN : Number(opp),
        goals: goals === '' ? undefined : Number(goals), assists: assists === '' ? undefined : Number(assists),
        kind, date, image: image || undefined, opponentClub: club?.name ?? (clubQ.trim() || undefined), website: String(f.get('website') ?? ''),
      });
      add(m); setSaved(m);
      setOpponent(''); setOwn(''); setOpp(''); setGoals(''); setAssists(''); setImage(''); setNote('');
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }

  return (
    <main id="main" className="px-5 pb-24 pt-32 md:px-10">
      <PageMeta title="Add match stats" description="Upload a match screenshot, check the numbers and add them to your Overall stats." path="/submit-stats" />
      <div className="mx-auto max-w-3xl">
        <PageHeader eyebrow="Overall stats" title="Add your match" lead="Upload a screenshot. It is read on your own phone, then you check the numbers and save. It only changes Overall stats." />
        {!authReady ? null : !authUser ? <LoginGate what="add match stats" /> : (
        <form onSubmit={submit} className="glass mt-10 grid gap-4 p-5 md:grid-cols-2 md:p-7">
          <PostingAs />
          <label className="block"><span className={label}>{isAdmin ? 'Player (admin: any player)' : 'Your name'}</span>
            <select required value={slug} disabled={locked} onChange={(e) => setSlug(e.target.value)} className={`${input} disabled:opacity-70`}>
              <option value="">{locked ? 'No player linked to your account' : 'Choose the player…'}</option>
              {players.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
            </select>
            {locked ? <span className="mt-1 block text-xs text-text-mid">{myPlayer ? 'You can only add your own stats.' : 'Your account is not linked to a squad player, so you cannot add stats yet. Ask an admin to link it.'}</span> : null}</label>
          <fieldset className="grid gap-3 md:col-span-2 md:grid-cols-2">
            <legend className={label}>Opponent: 1) club, 2) player</legend>
            <label className="block"><span className="mb-1 block text-xs text-text-mid">Step 1 · Opponent club</span>
              <input list="club-list" value={clubQ} onChange={(e) => chooseClub(e.target.value)} maxLength={60} placeholder="Type a club, e.g. El Galacticos" className={input} />
              <datalist id="club-list">{clubHits.map((c) => <option key={c.id} value={c.name} />)}</datalist></label>
            <label className="block"><span className="mb-1 block text-xs text-text-mid">Step 2 · Opponent player</span>
              {club && !typeOpp ? (
                <select required value={opponent} disabled={rosterBusy} onChange={(e) => { if (e.target.value === '__other') { setTypeOpp(true); setOpponent(''); } else setOpponent(e.target.value); }} className={input}>
                  <option value="">{rosterBusy ? 'Loading players…' : `Choose a ${club.name} player…`}</option>
                  {roster.map((n) => <option key={n} value={n}>{n}</option>)}
                  <option value="__other">Not listed: type a name</option>
                </select>
              ) : (
                <input required value={opponent} onChange={(e) => setOpponent(e.target.value)} maxLength={50} placeholder={club ? 'Type the player name' : 'Pick a club first, or type a name'} className={input} />
              )}</label>
          </fieldset>

          <div className="md:col-span-2">
            <span className={label}>Match screenshot</span>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void pick(e.target.files?.[0])}
              className="block w-full text-sm text-text-mid file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-xl file:border-0 file:bg-white/10 file:px-4 file:font-display file:text-xs file:font-bold file:uppercase file:text-text-hi" />
            {reading ? (
              <div className="mt-3" role="status" aria-live="polite">
                <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-aura-1 transition-[width]" style={{ width: `${Math.max(6, reading.pct)}%` }} /></div>
                <p className="mt-1 font-mono text-xs text-text-mid">Reading screenshot… {reading.pct}% ({reading.label}). First time may take a few seconds.</p>
              </div>
            ) : null}
            {image ? <img src={image} alt="Your screenshot preview" className="mt-3 max-h-56 rounded-xl" /> : null}
            {note ? <p className="mt-2 text-sm text-aura-2">{note}</p> : null}
          </div>

          {sides ? (
            <fieldset className="md:col-span-2">
              <legend className={label}>Which side were you on? (names in the game are just nicknames)</legend>
              <div className="flex flex-wrap gap-3">
                {(['left', 'right'] as const).map((side) => (
                  <label key={side} className="glass flex min-h-11 cursor-pointer items-center gap-2 px-4 text-sm text-text-hi" style={mySide === side ? { boxShadow: 'inset 0 0 0 1px var(--aura-1)' } : undefined}>
                    <input type="radio" name="side" className="accent-current" checked={mySide === side} onChange={() => chooseSide(side)} />
                    {side === 'left' ? `Left: ${sides.leftName || 'first'} (${sides.leftScore})` : `Right: ${sides.rightName || 'second'} (${sides.rightScore})`}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          <div className="grid grid-cols-2 gap-4">
            <label className="block"><span className={label}>Your goals (score)</span>
              <input required type="number" inputMode="numeric" min={0} max={30} value={own} onChange={(e) => setOwn(e.target.value)} className={input} /></label>
            <label className="block"><span className={label}>Opponent goals</span>
              <input required type="number" inputMode="numeric" min={0} max={30} value={opp} onChange={(e) => setOpp(e.target.value)} className={input} /></label>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label className="block"><span className={label}>Goals by you (optional)</span>
              <input type="number" inputMode="numeric" min={0} max={30} value={goals} onChange={(e) => setGoals(e.target.value)} className={input} /></label>
            <label className="block"><span className={label}>Assists (optional)</span>
              <input type="number" inputMode="numeric" min={0} max={30} value={assists} onChange={(e) => setAssists(e.target.value)} className={input} /></label>
          </div>
          <label className="block"><span className={label}>Match type</span>
            <select value={kind} onChange={(e) => setKind(e.target.value as MatchKind)} className={input}>
              {(Object.keys(KIND_LABEL) as MatchKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
            </select></label>
          <label className="block"><span className={label}>Date</span>
            <input required type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} className={input} /></label>
          {kind === 'cobeg' || kind === 'efob' ? (
            <p className="text-sm text-text-mid md:col-span-2">COBEG and eFOB matches are already collected automatically, so this one is saved but not added again to Overall.</p>
          ) : null}
          <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
          <div className="flex flex-wrap items-center gap-4 md:col-span-2">
            <button disabled={busy || !!reading} className="btn-primary min-h-11 px-6 font-display text-sm font-bold uppercase tracking-wider disabled:opacity-60">{busy ? 'Saving…' : 'Save match'}</button>
            <p role="alert" className="text-sm text-aura-3">{error}</p>
          </div>
        </form>
        )}

        {saved ? (
          <div className="glass mt-6 p-5" role="status">
            <p className="font-display text-lg font-bold text-text-hi">Saved: {saved.player} {saved.own}-{saved.opp} {saved.opponent} ({saved.result})</p>
            <p className="mt-1 text-sm text-text-mid">
              {saved.counted ? 'Added to Overall stats.' : 'Saved, but not added to Overall because it is already in COBEG/eFOB totals.'}{' '}
              <Link className="underline decoration-aura-1 underline-offset-4" to={`/player/${saved.slug}`}>See your profile</Link>
            </p>
          </div>
        ) : null}
        <p className="mt-6 text-xs text-text-mid">Max 10 matches per player per day. Wrong entry? Tell a captain. Screenshots are read in your browser; the image is only stored with the match so others can check it.</p>
      </div>
    </main>
  );
}
