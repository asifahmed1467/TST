/// <reference lib="dom" />
/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { QUALITY_PRESETS, downgrade, tierFromSignals } from '../src/hooks/useQualityTier';

describe('quality tiers', () => {
  it('presets match spec 9.2', () => {
    expect(QUALITY_PRESETS.high).toMatchObject({ dprCap: 2, heroParticles: 6000, bloom: 'full', chromaticAberration: true });
    expect(QUALITY_PRESETS.medium).toMatchObject({ dprCap: 1.5, heroParticles: 3000, bloom: 'half', shadows: 'off' });
    expect(QUALITY_PRESETS.low).toMatchObject({ dprCap: 1, heroParticles: 1200, bloom: 'off', cardAura: 'off' });
  });

  it('picks tier from hardware signals', () => {
    expect(tierFromSignals({ gpuTier: 3, cores: 12, memoryGB: 8, screenWidth: 1920 })).toBe('high');
    expect(tierFromSignals({ gpuTier: 2, cores: 8, memoryGB: 8 })).toBe('medium');
    expect(tierFromSignals({ gpuTier: 1 })).toBe('low');
    expect(tierFromSignals({ cores: 2 })).toBe('low');
    expect(tierFromSignals({ memoryGB: 4 })).toBe('medium');
    expect(tierFromSignals({ gpuTier: 3, isMobile: true, screenWidth: 390 })).toBe('medium');
    expect(tierFromSignals({ gpuTier: 3, saveData: true })).toBe('low');
    expect(tierFromSignals({})).toBe('high');
  });

  it('downgrade steps down and floors at low', () => {
    expect(downgrade('high')).toBe('medium');
    expect(downgrade('medium')).toBe('low');
    expect(downgrade('low')).toBe('low');
  });
});
