import { describe, expect, it } from 'vitest';
import { isDuplicate, resultOf, winRate } from '../src/friendly/stats';

describe('friendly stats helpers', () => {
  it('win rate is (W + D/2) / P x 100', () => {
    expect(winRate(1, 1, 3)).toBe(50);
    expect(winRate(2, 0, 3)).toBe(66.7);
    expect(winRate(0, 0, 0)).toBe(0);
  });
  it('result follows the score', () => {
    expect(resultOf(3, 1)).toBe('W');
    expect(resultOf(1, 1)).toBe('D');
    expect(resultOf(0, 2)).toBe('L');
  });
  it('flags a repeated entry, ignoring case and spaces, but not a different score', () => {
    const a = { player_slug: 'asif', match_date: '2026-12-20', opponent: 'Rivals', goals_for: 2, goals_against: 1 };
    expect(isDuplicate([a], { ...a, opponent: ' rivals ' })).toBe(true);
    expect(isDuplicate([a], { ...a, goals_for: 3 })).toBe(false);
    expect(isDuplicate([a], { ...a, player_slug: 'sabab' })).toBe(false);
  });
});
