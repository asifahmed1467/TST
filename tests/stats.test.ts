import { describe, expect, it } from 'vitest';
import { parseOcrText, parseScore } from '@/lib/ocrParse';
import { totalsFrom, type SubmittedMatch } from '@/lib/stats';
import { validateSubmission, dedupKey } from '../api/_statsCore';

const base = { slug: 'asif', player: 'Asif Ahmed', opponent: 'Team X', own: 3, opp: 1, kind: 'friendly', date: '2026-12-20' };
const now = new Date('2026-12-22T10:00:00Z');

describe('parseOcrText', () => {
  it('reads score, goals, assists', () => {
    const p = parseOcrText('FULL TIME  Asif 3 - 1 Rival\nGoals 2\nAssists: 1');
    expect(p).toMatchObject({ own: 3, opp: 1, goals: 2, assists: 1 });
  });
  it('fixes O/l digit mix-ups and ignores clocks', () => {
    expect(parseScore('45:12 then 2 : O')).toEqual({ own: 2, opp: 0 });
  });
  it('matches opponent and player names', () => {
    const p = parseOcrText('Jobaer Alam vs El Madridista Chittagong 1-0', ['El Madridista Chittagong'], [{ slug: 'jobaer-alam', name: 'Jobaer Alam' }]);
    expect(p.opponent).toBe('El Madridista Chittagong');
    expect(p.player).toBe('jobaer-alam');
  });
  it('returns nothing for garbage', () => { expect(parseOcrText('hello world')).toEqual({}); });
});

describe('validateSubmission', () => {
  it('derives the result from the score', () => {
    const v = validateSubmission(base, now);
    expect(v.ok && v.value.result).toBe('W');
    expect(v.ok && v.value.counted).toBe(true);
  });
  it('does not count COBEG/eFOB matches', () => {
    const v = validateSubmission({ ...base, kind: 'cobeg' }, now);
    expect(v.ok && v.value.counted).toBe(false);
  });
  it('rejects bad input', () => {
    expect(validateSubmission({ ...base, own: -1 }, now).ok).toBe(false);
    expect(validateSubmission({ ...base, opponent: ' ' }, now).ok).toBe(false);
    expect(validateSubmission({ ...base, date: '2027-05-01' }, now).ok).toBe(false);
    expect(validateSubmission({ ...base, slug: 'A B' }, now).ok).toBe(false);
  });
  it('dedups regardless of opponent case/punctuation', () => {
    expect(dedupKey({ ...base, opponent: 'Team  X!' })).toBe(dedupKey({ ...base, opponent: 'team x' }));
  });
});

describe('totalsFrom', () => {
  const m = (o: Partial<SubmittedMatch>): SubmittedMatch => ({ id: 'a', slug: 'asif', player: 'A', opponent: 'x', own: 2, opp: 1, result: 'W', kind: 'friendly', counted: true, date: '', createdAt: '', ...o });
  it('sums only counted matches', () => {
    const t = totalsFrom([m({}), m({ id: 'b', own: 0, opp: 0, result: 'D' }), m({ id: 'c', counted: false })]);
    expect(t.club).toMatchObject({ played: 2, wins: 1, draws: 1, gf: 2, ga: 1 });
    expect(t.bySlug.asif.played).toBe(2);
  });
});

import { parseHeader, parseScreen } from '@/lib/ocrParse';
describe('scoreboard header', () => {
  it('reads names and scores with a logo between the digits', () => {
    expect(parseHeader('LORD HUNTER 1 @ 1 TST-TERMINUS')).toEqual({ left: 'LORD HUNTER', right: 'TST-TERMINUS', leftScore: 1, rightScore: 1 });
  });
  it('puts the TST side as own, other as opponent, flags half time', () => {
    const r = parseScreen('TST-TERMINUS 3 e 0 LORD HUNTER', 'Half Time', [], [{ slug: 'x', name: 'Some One', gamertag: 'Terminus' }]);
    expect(r).toMatchObject({ own: 3, opp: 0, opponent: 'LORD HUNTER', phase: 'half', player: 'x', ownSide: 'left' });
    const r2 = parseScreen('LORD HUNTER 2 1 TST-TERMINUS', 'Full Time');
    expect(r2).toMatchObject({ own: 1, opp: 2, ownSide: 'right', phase: 'full' });
  });
});
