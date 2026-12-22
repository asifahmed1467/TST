// WebGL pitch (lazy). Same props as Pitch2D so Tactics can swap them. The 2D board is the
// loading placeholder and the error fallback; formation moves use the motion engine's curved tween.
import { lazy, Suspense, useRef } from 'react';
import { SceneBoundary } from '@/components/ui/SceneBoundary';
import { usePitchCustomMove } from '@/motion';
import type { Formation } from '@/types/formation';
import type { Player } from '@/types/player';
import type { CameraPreset as SceneCamera, PitchSceneHandle } from '@/three/scenes/PitchScene';
import { Pitch2D, type CameraPreset } from './Pitch2D';

const PitchScene = lazy(() => import('@/three/scenes/PitchScene'));

const SCENE_CAMERA: Record<CameraPreset, SceneCamera> = { broadcast: 'broadcast', top: 'top-down', behind: 'behind-goal' };

interface Props {
  formation: Formation;
  slots: (string | null)[];
  bySlug: Map<string, Player>;
  camera: CameraPreset;
  selectedSlot: number | null;
  onSlot: (index: number) => void;
  onDropOn: (index: number, payload: string) => void;
  onFail: () => void;
}

export function Pitch3D({ onFail, ...p }: Props) {
  const sceneRef = useRef<PitchSceneHandle>(null);
  const customMove = usePitchCustomMove(sceneRef);
  const assignments = p.slots.map((s) => (s ? p.bySlug.get(s) : undefined));
  const fallback = <Pitch2D {...p} />;
  return (
    <SceneBoundary fallback={fallback} onError={onFail}>
      <Suspense fallback={fallback}>
        <div
          data-testid="pitch-3d"
          role="group"
          aria-label={`3D pitch, formation ${p.formation.name}. Switch to the 2D board for keyboard placement.`}
          className="relative mx-auto aspect-[68/105] w-full touch-pan-y overflow-hidden rounded-[22px]"
          style={{ maxWidth: 'min(34rem, calc(76dvh * 0.6476))', boxShadow: 'var(--glow-soft)' }}
        >
          <PitchScene
            ref={sceneRef}
            className="absolute inset-0"
            formation={p.formation}
            assignments={assignments}
            selectedSlot={p.selectedSlot}
            cameraPreset={SCENE_CAMERA[p.camera]}
            customMove={customMove}
            onSlotClick={p.onSlot}
            onTokenDrop={(slot, info) =>
              p.onDropOn(slot, info.source === 'pitch' ? `slot:${info.fromSlot ?? -1}` : (info.playerId ?? ''))
            }
          />
        </div>
      </Suspense>
    </SceneBoundary>
  );
}

export default Pitch3D;
