// /tactics — formation board UI (§5.3). The CSS/SVG 2D pitch is the fully working board.
// The lazy 3D PitchScene is the default view on webglOk && quality !== 'low'; a toggle switches back to the
// 2D board (loading placeholder, error fallback and the keyboard-friendly view).
import { usePlayersVersion } from '@/store/usePlayerEditsStore';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AuraButton } from '@/components/ui/AuraButton';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageMeta } from '@/components/ui/PageMeta';
import { club } from '@/config/club.config';
import { formations, getFormation } from '@/data/formations';
import { getAllPlayers, sortPlayers } from '@/data/selectors';
import { useIgnite } from '@/motion';
import { useAppStore, useEffectiveQuality } from '@/store/useAppStore';
import { Bench } from './tactics/Bench';
import { CAMERAS, Pitch2D, type CameraPreset } from './tactics/Pitch2D';
const Pitch3D = lazy(() => import('./tactics/Pitch3D'));
import { assign, autoFill, clearSlot, swapSlots } from './tactics/lineupLogic';
import { buildShareUrl, decodeLineup, encodeLineup, type LineupState } from './tactics/lineupUrl';

type Selection = { kind: 'bench'; slug: string } | { kind: 'slot'; index: number } | null;

const chip =
  'inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border px-4 font-mono text-xs font-semibold uppercase tracking-[0.14em] transition-[color,background,border-color,box-shadow] duration-300';
const on = { borderColor: 'color-mix(in srgb, var(--c) 70%, transparent)', background: 'color-mix(in srgb, var(--c) 16%, transparent)', boxShadow: 'var(--glow-soft)' };

export default function Tactics() {
  const pv = usePlayersVersion();
  const players = useMemo(() => sortPlayers('overall', getAllPlayers()), [pv]); // eslint-disable-line react-hooks/exhaustive-deps
  const bySlug = useMemo(() => new Map(players.map((p) => [p.slug, p])), [players]);
  const [params, setParams] = useSearchParams();
  const headRef = useRef<HTMLDivElement>(null);
  useIgnite(headRef, { y: 24 });

  const [lineup, setLineup] = useState<LineupState>(() => {
    const fromUrl = decodeLineup(window.location.search, players.map((p) => p.slug), formations.map((f) => f.name));
    if (fromUrl) return fromUrl;
    const f = getFormation(club.defaultFormation);
    return { formation: f.name, slots: autoFill(f, players) };
  });
  const webglOk = useAppStore((st) => st.webglOk);
  const quality = useEffectiveQuality();
  const [sceneFailed, setSceneFailed] = useState(false);
  const can3D = webglOk && quality !== 'low' && !sceneFailed;
  // Automated browsers keep the DOM board (stable selectors); people get 3D.
  const [want3D, setWant3D] = useState(() => typeof navigator === 'undefined' || !navigator.webdriver);
  const view3D = can3D && want3D;
  const [camera, setCamera] = useState<CameraPreset>('broadcast');
  const [selected, setSelected] = useState<Selection>(null);
  const [benchOpen, setBenchOpen] = useState(false);
  const [status, setStatus] = useState('');

  const formation = getFormation(lineup.formation);
  const benched = useMemo(() => players.filter((p) => !lineup.slots.includes(p.slug)), [players, lineup.slots]);

  // keep the address bar a live, shareable lineup link
  const query = useMemo(() => encodeLineup(lineup), [lineup]);
  useEffect(() => {
    if (params.toString() !== query) setParams(query, { replace: true });
  }, [query, params, setParams]);

  const setSlots = useCallback((slots: (string | null)[]) => setLineup((l) => ({ ...l, slots })), []);

  const changeFormation = (name: string) => {
    if (name === lineup.formation) return;
    const f = getFormation(name);
    // keep the players already on the pitch first so they stay in the XI where they fit
    const onPitch = lineup.slots.map((s) => (s ? bySlug.get(s) : undefined)).filter((p): p is NonNullable<typeof p> => Boolean(p));
    const pool = [...onPitch, ...players.filter((p) => !lineup.slots.includes(p.slug))];
    setLineup({ formation: f.name, slots: autoFill(f, pool) });
    setSelected(null);
    setStatus(`Formation ${f.name}`);
  };

  const place = (index: number, slug: string) => {
    setSlots(assign(lineup.slots, index, slug));
    setStatus(`${bySlug.get(slug)?.name ?? 'Player'} placed at ${formation.slots[index].role}`);
    setSelected(null);
  };

  const onSlot = (index: number) => {
    if (selected?.kind === 'bench') return place(index, selected.slug);
    if (selected?.kind === 'slot') {
      if (selected.index !== index) {
        setSlots(swapSlots(lineup.slots, selected.index, index));
        setStatus('Positions swapped');
      }
      return setSelected(null);
    }
    setSelected({ kind: 'slot', index });
    const p = lineup.slots[index] ? bySlug.get(lineup.slots[index] as string) : undefined;
    setStatus(p ? `${p.name} selected. Tap another slot to swap or a bench player to replace.` : `${formation.slots[index].role} slot selected. Choose a bench player.`);
  };

  const onBench = (slug: string) => {
    if (selected?.kind === 'slot') {
      place(selected.index, slug);
      return;
    }
    if (selected?.kind === 'bench' && selected.slug === slug) return setSelected(null);
    setSelected({ kind: 'bench', slug });
    setStatus(`${bySlug.get(slug)?.name ?? 'Player'} selected. Tap a slot on the pitch.`);
    setBenchOpen(false); // sheet collapses so the slots are tappable
  };

  const onDropOn = (index: number, payload: string) => {
    const [kind, value] = payload.split(':');
    if (kind === 'bench' && bySlug.has(value)) place(index, value);
    else if (kind === 'slot') {
      const from = Number(value);
      if (Number.isInteger(from) && from !== index && from >= 0 && from < lineup.slots.length) {
        setSlots(swapSlots(lineup.slots, from, index));
        setStatus('Positions swapped');
      }
    }
  };

  const share = async () => {
    const url = buildShareUrl(window.location.origin, lineup);
    try {
      await navigator.clipboard.writeText(url);
      setStatus('Lineup link copied to clipboard');
    } catch {
      window.prompt('Copy this lineup link', url);
      setStatus('Lineup link ready to copy');
    }
  };

  const clear = () => {
    if (selected?.kind === 'slot') {
      setSlots(clearSlot(lineup.slots, selected.index));
      setSelected(null);
      setStatus('Slot cleared');
    }
  };

  const hint =
    selected?.kind === 'bench'
      ? `Tap a slot to place ${bySlug.get(selected.slug)?.name ?? 'the player'}.`
      : selected?.kind === 'slot'
        ? 'Tap a bench player to place, or another slot to swap.'
        : 'Tap a player, then a slot. On desktop, drag and drop.';

  return (
    <main id="main" className="page-shell !pb-28 lg:!pb-24" aria-labelledby="page-title">
      <PageMeta
        title={`Tactics board — formations & lineups | ${club.name}`}
        description={`Build a starting XI for ${club.name}: pick a formation, swap players, switch camera angles and share the lineup link.`}
        path="/tactics"
      />
      <div aria-hidden className="page-glow" />
      <div className="relative mx-auto max-w-7xl">
        <div ref={headRef}>
          <PageHeader eyebrow="Formation board" title="Tactics" lead="Pick a formation, drop your players into place and share the lineup." />
        </div>

        <div className="mt-8 grid gap-6 md:mt-10 lg:grid-cols-[17rem_minmax(0,1fr)_19rem] lg:items-start lg:gap-8">
          <section aria-label="Board controls" className="glass flex flex-col gap-4 p-4 lg:sticky lg:top-24">
            <div>
              <h2 className="mb-2 !text-xs !font-semibold !tracking-[0.2em] text-text-mid" style={{ fontFamily: 'JetBrains Mono, monospace' }}>Formation</h2>
              <div role="group" aria-label="Formation" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 snap-row lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
                {formations.map((f) => (
                  <AuraButton
                    key={f.name}
                    aria-pressed={f.name === lineup.formation}
                    onClick={() => changeFormation(f.name)}
                    className={`${chip} ${f.name === lineup.formation ? 'text-text-hi' : 'border-white/10 bg-glass text-text-mid hover:text-text-hi'}`}
                    style={f.name === lineup.formation ? on : undefined}
                  >
                    {f.name}
                  </AuraButton>
                ))}
              </div>
            </div>
            <div>
              <h2 className="mb-2 !text-xs !font-semibold !tracking-[0.2em] text-text-mid" style={{ fontFamily: 'JetBrains Mono, monospace' }}>Camera</h2>
              <div role="group" aria-label="Camera preset" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 snap-row lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
                {CAMERAS.map((c) => (
                  <AuraButton
                    key={c.id}
                    aria-pressed={camera === c.id}
                    onClick={() => setCamera(c.id)}
                    className={`${chip} ${camera === c.id ? 'text-text-hi' : 'border-white/10 bg-glass text-text-mid hover:text-text-hi'}`}
                    style={camera === c.id ? { ...on, ['--c' as string]: 'var(--aura-2)' } : undefined}
                  >
                    {c.label}
                  </AuraButton>
                ))}
              </div>
            </div>
            {can3D ? (
              <div>
                <h2 className="mb-2 !text-xs !font-semibold !tracking-[0.2em] text-text-mid" style={{ fontFamily: 'JetBrains Mono, monospace' }}>View</h2>
                <div role="group" aria-label="Board view" className="flex gap-2">
                  {([['3D', true], ['2D board', false]] as const).map(([label, v]) => (
                    <AuraButton
                      key={label}
                      aria-pressed={want3D === v}
                      onClick={() => setWant3D(v)}
                      className={`${chip} ${want3D === v ? 'text-text-hi' : 'border-white/10 bg-glass text-text-mid hover:text-text-hi'}`}
                      style={want3D === v ? { ...on, ['--c' as string]: 'var(--aura-2)' } : undefined}
                    >
                      {label}
                    </AuraButton>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <AuraButton idle className="btn-primary !min-h-11" onClick={share}>Share lineup</AuraButton>
              <AuraButton className="btn-ghost !min-h-11" onClick={clear} disabled={selected?.kind !== 'slot'} aria-disabled={selected?.kind !== 'slot'}>
                Clear slot
              </AuraButton>
            </div>
            <p role="status" aria-live="polite" className="min-h-[2.5rem] text-sm text-text-mid">{status || 'Ready.'}</p>
          </section>

          <section aria-label="Pitch" className="min-w-0 pb-4 lg:pb-0">
            {players.length === 0 && (
              <p role="status" className="mb-4 text-center text-text-mid">No players on the roster yet. Slots stay open until players join.</p>
            )}
            {(() => {
              const boardProps = {
                formation,
                slots: lineup.slots,
                bySlug,
                camera,
                selectedSlot: selected?.kind === 'slot' ? selected.index : null,
                onSlot,
                onDropOn,
              };
              return view3D ? (
                <Suspense fallback={<Pitch2D {...boardProps} />}>
                  <Pitch3D {...boardProps} onFail={() => setSceneFailed(true)} />
                </Suspense>
              ) : (
                <Pitch2D {...boardProps} />
              );
            })()}
          </section>

          <Bench
            players={benched}
            total={players.length}
            selectedSlug={selected?.kind === 'bench' ? selected.slug : null}
            hint={hint}
            open={benchOpen}
            onToggle={() => setBenchOpen((o) => !o)}
            onPick={onBench}
          />
        </div>
      </div>
    </main>
  );
}
