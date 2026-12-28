import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { players } from '@/data/players';
import { useAuth } from '@/app/auth/AuthContext';
import { supabase, type Profile, type Role } from '@/app/supabase';
import { Guard, card, page } from '@/friendly/Guard';
import { useAsync } from '@/friendly/useAsync';

const nameOf = (slug: string | null) => (slug ? players.find((p) => p.slug === slug)?.name ?? slug : 'no player');
const small = 'min-h-11 rounded-xl bg-white/10 px-3 text-sm font-semibold text-white disabled:opacity-40';

async function load(): Promise<Profile[]> {
  const { data, error } = await supabase!.from('profiles').select('id,email,display_name,role,player_slug,is_other').order('created_at', { ascending: false });
  if (error) throw error;
  return (data as Profile[]) ?? [];
}

function View() {
  const { profile: me } = useAuth();
  const { data, error, reload } = useAsync(load, []);
  const [msg, setMsg] = useState('');
  const act = async (fn: 'set_role' | 'release_player', args: Record<string, string>) => {
    setMsg('');
    const { error: e } = await supabase!.rpc(fn, args);
    if (e) setMsg(e.message); else reload();
  };
  const setRole = (id: string, role: Role) => act('set_role', { p_user: id, p_role: role });
  const order: Record<Role, number> = { pending: 0, admin: 1, member: 2 };
  const rows = [...(data ?? [])].sort((a, b) => order[a.role] - order[b.role]);

  return (
    <main id="main" className={page}>
      <Helmet><title>Admin</title></Helmet>
      <h1 className="font-display text-4xl font-black uppercase text-text-hi">Admin</h1>
      <p className="mt-1 text-sm text-text-mid">Manage roles. Suspended accounts are listed first. New sign-ups are members automatically.</p>
      {msg && <p role="alert" className="mt-4 rounded-2xl border border-red-400/40 bg-red-500/10 p-3 text-red-200">{msg}</p>}
      {error && <p className="mt-4 text-red-300">{error}</p>}
      <ul className="mt-5 flex flex-col gap-3">
        {rows.map((u) => (
          <li key={u.id} className={`${card} flex flex-col gap-3`}>
            <div>
              <p className="break-all text-white">{u.display_name || u.email}</p>
              <p className="break-all text-xs text-text-mid">{u.email} · {nameOf(u.player_slug)} · <b className={u.role === 'pending' ? 'text-amber-300' : 'text-emerald-300'}>{u.role}</b></p>
            </div>
            <div className="flex flex-wrap gap-2">
              {u.role === 'pending' && <button className={`${small} !bg-emerald-600`} onClick={() => setRole(u.id, 'member')}>Reinstate</button>}
              {u.role === 'member' && <button className={small} onClick={() => setRole(u.id, 'admin')}>Make admin</button>}
              {u.role === 'admin' && u.id !== me?.id && <button className={small} onClick={() => setRole(u.id, 'member')}>Remove admin</button>}
              {u.role === 'member' && <button className={small} onClick={() => setRole(u.id, 'pending')}>Suspend</button>}
              {u.player_slug && u.id !== me?.id && <button className={small} onClick={() => act('release_player', { p_user: u.id })}>Free player</button>}
            </div>
          </li>
        ))}
        {data && !rows.length && <li className="text-text-mid">No accounts yet.</li>}
      </ul>
    </main>
  );
}

export default function AppAdmin() { return <Guard need="admin"><View /></Guard>; }
