// Reads a screenshot fully inside the browser (Tesseract.js): no server cost, no API limits, image never needs to leave the phone.
// The library and its language data are loaded only when someone actually uploads a screenshot.
export async function preprocess(file: File): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(2, Math.max(1, 1600 / Math.max(bmp.width, bmp.height)));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0, c.width, c.height);
  // Colours are left as they are: stretching contrast made yellow-on-blue labels (e.g. "Half Time") unreadable.
  return c;
}

/** Crops the scoreboard strip (top band of the result screen) and enlarges it so the names and digits read cleanly. */
function headerBand(src: HTMLCanvasElement): HTMLCanvasElement {
  const y = Math.round(src.height * 0.1), h = Math.round(src.height * 0.2);
  const k = Math.min(3, 2200 / src.width);
  const c = document.createElement('canvas');
  c.width = Math.round(src.width * k); c.height = Math.round(h * k);
  c.getContext('2d')!.drawImage(src, 0, y, src.width, h, 0, 0, c.width, c.height);
  return c;
}

export interface OcrResult { text: string; header: string; boxes: { left?: number; right?: number } }

/** The big score digits sit in two boxes either side of the logo; they use a stylised font, so read each on its own. */
async function scoreBox(bmp: ImageBitmap, x0: number, x1: number, worker: { setParameters: (p: never) => Promise<unknown>; recognize: (c: HTMLCanvasElement) => Promise<{ data: { text: string } }> }): Promise<number | undefined> {
  const sx = bmp.width * x0, sw = bmp.width * (x1 - x0), sy = bmp.height * 0.145, sh = bmp.height * 0.095, k = 6;
  const c = document.createElement('canvas');
  c.width = Math.round(sw * k); c.height = Math.round(sh * k);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const id = g.getImageData(0, 0, c.width, c.height), a = id.data;
  for (let i = 0; i < a.length; i += 4) { const o = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2] < 110 ? 0 : 255; a[i] = a[i + 1] = a[i + 2] = o; }
  g.putImageData(id, 0, 0);
  const f = document.createElement('canvas');
  f.width = c.width + 80; f.height = c.height + 80;
  const fg = f.getContext('2d')!; fg.fillStyle = '#fff'; fg.fillRect(0, 0, f.width, f.height); fg.drawImage(c, 40, 40);
  const t = (await worker.recognize(f)).data.text.replace(/\D/g, '');
  return t ? Number(t.slice(0, 2)) : undefined;
}

export async function readScreenshot(file: File, onProgress?: (pct: number, label: string) => void): Promise<OcrResult> {
  const canvas = await preprocess(file);
  const { createWorker } = await import('tesseract.js');
  let stage = 0;
  const worker = await createWorker('eng', 1, {
    logger: (m: { status: string; progress: number }) => onProgress?.(Math.round(((stage + m.progress) / 3) * 100), m.status),
  });
  try {
    // Sparse-text mode suits game UIs (scattered labels and numbers) far better than the default page mode.
    await worker.setParameters({ tessedit_pageseg_mode: '11' as never });
    const full = await worker.recognize(canvas);
    stage = 1;
    await worker.setParameters({ tessedit_pageseg_mode: '6' as never });
    const head = await worker.recognize(headerBand(canvas));
    const bmp = await createImageBitmap(file);
    await worker.setParameters({ tessedit_pageseg_mode: '7' as never, tessedit_char_whitelist: '0123456789' } as never);
    const left = await scoreBox(bmp, 0.44, 0.485, worker as never), right = await scoreBox(bmp, 0.515, 0.56, worker as never);
    return { text: full.data.text, header: head.data.text, boxes: { left, right } };
  } finally {
    await worker.terminate();
  }
}
