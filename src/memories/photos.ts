/** Squad memories. Add a photo: drop a .webp in public/memories and add a line here. */
export interface MemoryPhoto { id: string; src: string; width: number; height: number; alt: string }

export const memoryPhotos: MemoryPhoto[] = [
  { id: 'm01', src: '/memories/m01.webp', width: 1280, height: 960, alt: 'TST squad memory 1' },
  { id: 'm02', src: '/memories/m02.webp', width: 1280, height: 960, alt: 'TST squad memory 2' },
  { id: 'm03', src: '/memories/m03.webp', width: 1280, height: 960, alt: 'TST squad memory 3' },
  { id: 'm04', src: '/memories/m04.webp', width: 1280, height: 960, alt: 'TST squad memory 4' },
  { id: 'm05', src: '/memories/m05.webp', width: 1280, height: 835, alt: 'TST squad memory 5' },
  { id: 'm06', src: '/memories/m06.webp', width: 1280, height: 960, alt: 'TST squad memory 6' },
  { id: 'm07', src: '/memories/m07.webp', width: 1280, height: 960, alt: 'TST squad memory 7' },
  { id: 'm08', src: '/memories/m08.webp', width: 1536, height: 1024, alt: 'TST squad memory 8' },
];
