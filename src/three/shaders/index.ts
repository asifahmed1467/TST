import { AURA_UNIFORM_GLSL } from '../uniforms';
import sphereVert from './auraSphere.vert';
import sphereFrag from './auraSphere.frag';
import particlesVert from './particles.vert';
import particlesFrag from './particles.frag';
import streaksVert from './streaks.vert';
import streaksFrag from './streaks.frag';
import cardVert from './card.vert';
import holoCardFrag from './holoCard.frag';
import cardEmbersVert from './cardEmbers.vert';
import cardEmbersFrag from './cardEmbers.frag';
import auraFlameFrag from './auraFlame.frag';
import pitchVert from './pitch.vert';
import pitchFrag from './pitch.frag';
import lightConeVert from './lightCone.vert';
import lightConeFrag from './lightCone.frag';
import motesVert from './motes.vert';
import motesFrag from './motes.frag';
import tokenCardVert from './tokenCard.vert';
import tokenCardFrag from './tokenCard.frag';
import tokenGlowVert from './tokenGlow.vert';
import tokenGlowFrag from './tokenGlow.frag';
import godRaysVert from './godRays.vert';
import godRaysFrag from './godRays.frag';
import glowDiscFrag from './glowDisc.frag';
import portalFrag from './portal.frag';
import portalParticlesVert from './portalParticles.vert';
import portalParticlesFrag from './portalParticles.frag';

/** Prepend the §17.7 uniform declarations to a shader body. */
export const withAura = (src: string): string => `${AURA_UNIFORM_GLSL}\n${src}`;

export const shaders = {
  sphere: { vert: withAura(sphereVert), frag: withAura(sphereFrag) },
  particles: { vert: withAura(particlesVert), frag: withAura(particlesFrag) },
  streaks: { vert: streaksVert, frag: withAura(streaksFrag) },
  holoCard: { vert: cardVert, frag: withAura(holoCardFrag) },
  cardEmbers: { vert: withAura(cardEmbersVert), frag: withAura(cardEmbersFrag) },
  auraFlame: { vert: cardVert, frag: withAura(auraFlameFrag) },
  pitch: { vert: pitchVert, frag: withAura(pitchFrag) },
  lightCone: { vert: withAura(lightConeVert), frag: withAura(lightConeFrag) },
  motes: { vert: withAura(motesVert), frag: withAura(motesFrag) },
  tokenCard: { vert: withAura(tokenCardVert), frag: withAura(tokenCardFrag) },
  tokenGlow: { vert: withAura(tokenGlowVert), frag: withAura(tokenGlowFrag) },
  godRays: { vert: godRaysVert, frag: withAura(godRaysFrag) },
  glowDisc: { vert: cardVert, frag: withAura(glowDiscFrag) },
  portal: { vert: cardVert, frag: withAura(portalFrag) },
  portalParticles: { vert: withAura(portalParticlesVert), frag: withAura(portalParticlesFrag) },
} as const;
