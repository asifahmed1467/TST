// Shared pointer tracker: one passive listener for the whole app.
// `usePointer()` returns a STABLE mutable object updated in place (no re-renders):
// read it inside rAF / GSAP ticker / useFrame. nx, ny are -1..1 (y up is negative = top).
import { useEffect } from 'react';

export interface PointerState {
  x: number;
  y: number;
  nx: number;
  ny: number;
}

export const pointer: PointerState = { x: 0, y: 0, nx: 0, ny: 0 };

let refs = 0;
let off: (() => void) | null = null;

function attach() {
  const move = (e: PointerEvent) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.nx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ny = (e.clientY / window.innerHeight) * 2 - 1;
  };
  window.addEventListener('pointermove', move, { passive: true });
  return () => window.removeEventListener('pointermove', move);
}

export function usePointer(): PointerState {
  useEffect(() => {
    if (refs++ === 0) off = attach();
    return () => {
      if (--refs === 0) {
        off?.();
        off = null;
      }
    };
  }, []);
  return pointer;
}

export default usePointer;
