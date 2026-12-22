// ScrollWorld shader set. Every shader gets the §17.7 uniform block + the world palette helpers.
import { AURA_UNIFORM_GLSL } from '../uniforms';
import common from './worldCommon.glsl';
import bgVert from './worldBg.vert';
import bgFrag from './worldBg.frag';
import ringsVert from './worldRings.vert';
import ringsFrag from './worldRings.frag';
import streaksVert from './worldStreaks.vert';
import streaksFrag from './worldStreaks.frag';
import dustVert from './worldDust.vert';
import dustFrag from './worldDust.frag';

const w = (src: string): string => `${AURA_UNIFORM_GLSL}\n${common}\n${src}`;

export const worldShaders = {
  bg: { vert: w(bgVert), frag: w(bgFrag) },
  rings: { vert: w(ringsVert), frag: w(ringsFrag) },
  streaks: { vert: w(streaksVert), frag: w(streaksFrag) },
  dust: { vert: w(dustVert), frag: w(dustFrag) },
} as const;
