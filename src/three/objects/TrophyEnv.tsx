// TrophyEnvironment — tiny procedural environment map (drei <Environment> with Lightformers; rendered ONCE into a
// small cube, no HDR download). Colours come from the aura palette so the gold picks up violet/cyan rim light.
import { Environment, Lightformer } from '@react-three/drei';
import { palette } from '@/motion/palette';

export function TrophyEnvironment({ resolution = 64, intensity = 1 }: { resolution?: number; intensity?: number }) {
  return (
    <Environment resolution={resolution} frames={1} background={false}>
      <Lightformer form="rect" intensity={5 * intensity} color="white" position={[0, 6, -2]} scale={[12, 3, 1]} />
      <Lightformer form="rect" intensity={3 * intensity} color={palette.aura2} position={[-7, 1.5, 2]} scale={[2.5, 8, 1]} />
      <Lightformer form="rect" intensity={3 * intensity} color={palette.aura1} position={[7, 1.5, 2]} scale={[2.5, 8, 1]} />
      <Lightformer form="rect" intensity={2 * intensity} color={palette.aura3} position={[0, 1, 8]} scale={[10, 2, 1]} />
      <Lightformer form="ring" intensity={2 * intensity} color={palette.legend} position={[0, -1, -6]} scale={5} />
    </Environment>
  );
}

export default TrophyEnvironment;
