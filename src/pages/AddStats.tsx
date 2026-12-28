import { useRef, useState, type FormEvent } from 'react';
import { Helmet } from 'react-helmet-async';
import { useNavigate } from 'react-router-dom';
import { players } from '@/data/players';
import { useAuth } from '@/app/auth/AuthContext';
import { addMatch, compressShot, deleteMatch, getRecent, removeShot, uploadShot } from '@/friendly/api';
import { Guard, card, page } from '@/friendly/Guard';
import { isDuplicate, resultOf } from '@/friendly/stats';
import { enqueue, isNetworkError } from '@/friendly/offline';

const field = 'h-14 w-full rounded-2xl border border-white/15 bg-white/[0.07] px-4 text-base text-white outline-none focus:border-[color:var(--aura-2)]';

function Stepper({ label, value, onChange, max = 50 }: { label: string; value: number; onChange: (n: number) => void; max?: number }) {
  const b = 'h-14 w-14 rounded-2xl bg-white/10 text-2xl font-bold text-white active:scale-95 disabled:opacity-30';
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-base text-white">{label}</span>
      <div className="flex items-center gap-3">
        <button type="button" className={b} aria-label={`${label} minus`} disabled={value <= 0} onClick={() => onChange(value - 1)}>−</button>
        <output className="w-10 text-center font-mono text-2xl font-bold tabular-nums text-white" aria-label={label}>{value}</output>
        <button type="button" className={b} aria-label={`${label} plus`} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
      </div>
    </div>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

function Form() {
  const { profile, session } = useAuth();
  const nav = useNavigate();
  const isAdmin = profile?.role === 'admin';
  const [who, setWho] = useState(profile?.player_slug ?? '');
  const [date, setDate] = useState(today());
  const [internal, setInternal] = useState(false);
  const [oppSlug, setOppSlug] = useState('');
  const [oppName, setOppName] = useState('');
  const [gf, setGf] = useState(0);
  const [ga, setGa] = useState(0);
  const [goals, setGoals] = useState(0);
  const [assists, setAssists] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [warn, setWarn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [undo, setUndo] = useState<{ id: string; shot: string | null } | null>(null);
  const timer = useRef<number>();

  const result = resultOf(gf, ga);
  const opponent = internal ? (players.find((p) => p.slug === oppSlug)?.name ?? '') : oppName.trim();

  const save = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    if (!opponent) { setErr('Enter who you played.'); return; }
    if (internal && oppSlug === who) { setErr('You cannot play against yourself.'); return; }
    if (date > today()) { setErr('The date cannot be in the future.'); return; }
    if (goals > gf) { setErr('Your goals cannot be more than your team score.'); return; }
    const entry = { player_slug: who, match_date: date, opponent, opponent_slug: internal ? oppSlug : null, result, goals_for: gf, goals_against: ga, player_goals: goals, player_assists: assists };
    setBusy(true);
    try {
      if (!warn) {
        const recent = await getRecent(60, who);
        if (isDuplicate(recent, entry)) { setWarn(true); setBusy(false); return; }
      }
      let shot: string | null = null;
      if (file) shot = await uploadShot(await compressShot(file), session!.user.id);
      let id: string;
      try { id = await addMatch({ ...entry, screenshot_path: shot }, session!.user.id); }
      catch (x) { if (shot) await removeShot(shot); throw x; }
      setUndo({ id, shot });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => nav('/friendly'), 8000);
      setWarn(false); setGf(0); setGa(0); setGoals(0); setAssists(0); setFile(null); setOppName('');
    } catch (x) {
      if (isNetworkError(x)) {
        enqueue(session!.user.id, entry);
        setErr(file ? 'No internet: saved on your phone and will be sent later (without the screenshot).' : 'No internet: saved on your phone and will be sent when you are back online.');
        setGf(0); setGa(0); setGoals(0); setAssists(0); setFile(null); setOppName(''); setBusy(false);
        return;
      }
      setErr(x instanceof Error ? x.message : 'Could not save. Check your internet and try again.');
    }
    setBusy(false);
  };
  const doUndo = async () => {
    if (!undo) return;
    window.clearTimeout(timer.current);
    try { await deleteMatch(undo.id, undo.shot); setUndo(null); } catch { setErr('Could not undo. Remove it from the Friendly tab.'); }
  };

  return (
    <main id="main" className={page}>
      <Helmet><title>Add match stats</title></Helmet>
      <h1 className="font-display text-4xl font-black uppercase text-text-hi">Add stats</h1>
      <p className="mt-1 text-sm text-text-mid">Friendly matches only. These are kept apart from the COBEG numbers.</p>
      {undo && (
        <div role="status" className="mt-4 flex items-center justify-between rounded-2xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-3 text-emerald-100">
          <span>Saved.</span><button type="button" onClick={doUndo} className="min-h-11 px-3 font-bold underline">Undo</button>
        </div>
      )}
      <form onSubmit={save} className="mt-5 flex max-w-xl flex-col gap-4">
        {isAdmin && (
          <select className={field} value={who} onChange={(e) => setWho(e.target.value)} aria-label="Player" required>
            <option value="">Whose stats?</option>
            {players.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
          </select>
        )}
        <input className={field} type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} aria-label="Match date" required />
        <div className={`${card} flex flex-col gap-3`}>
          <label className="flex min-h-11 items-center gap-3 text-white"><input type="checkbox" className="h-6 w-6" checked={internal} onChange={(e) => setInternal(e.target.checked)} /> Opponent is a TST player (Internal)</label>
          {internal ? (
            <select className={field} value={oppSlug} onChange={(e) => setOppSlug(e.target.value)} aria-label="Opponent player" required>
              <option value="">Choose opponent…</option>
              {players.filter((p) => p.slug !== who).map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
            </select>
          ) : (
            <input className={field} placeholder="Opponent name" maxLength={60} value={oppName} onChange={(e) => setOppName(e.target.value)} aria-label="Opponent name" required />
          )}
        </div>
        <div className={`${card} flex flex-col gap-4`}>
          <Stepper label="Your team" value={gf} onChange={setGf} />
          <Stepper label="Opponent" value={ga} onChange={setGa} />
          <p className="text-center text-sm text-text-mid">Result: <b className={result === 'W' ? 'text-emerald-300' : result === 'L' ? 'text-red-300' : 'text-amber-300'}>{result === 'W' ? 'Win' : result === 'L' ? 'Loss' : 'Draw'}</b></p>
        </div>
        <div className={`${card} flex flex-col gap-4`}>
          <Stepper label="My goals" value={goals} onChange={setGoals} />
          <Stepper label="My assists" value={assists} onChange={setAssists} />
        </div>
        <label className={`${card} block text-sm text-text-mid`}>
          Screenshot (optional, auto-shrunk under 500 KB)
          <input type="file" accept="image/*" className="mt-2 block w-full text-white" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        {warn && <p role="alert" className="rounded-2xl border border-amber-400/50 bg-amber-500/10 p-4 text-amber-100">You already added a match with this player, date, opponent and score. Tap again to add it anyway.</p>}
        {err && <p role="alert" className="rounded-2xl border border-red-400/40 bg-red-500/10 p-4 text-red-200">{err}</p>}
        <button disabled={busy || !who} className="h-14 rounded-2xl bg-[linear-gradient(90deg,#7c3aed,#06b6d4)] text-base font-bold uppercase tracking-wider text-white disabled:opacity-50">{busy ? 'Saving…' : warn ? 'Add anyway' : 'Save match'}</button>
        {!who && <p className="text-sm text-amber-200">Your account has no player linked yet.</p>}
      </form>
    </main>
  );
}

export default function AddStats() { return <Guard><Form /></Guard>; }
