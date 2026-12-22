// Reads a screenshot fully inside the browser (Tesseract.js): no server cost, no API limits, image never needs to leave the phone.
// The library and its language data are loaded only when someone actually uploads a screenshot.
export async function preprocess(file: File): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(2, Math.max(1, 1600 / Math.max(bmp.width, bmp.height)));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0, c.width, c.height);
  // Grayscale + contrast stretch helps on the dark game UI with light text.
  const img = g.getImageData(0, 0, c.width, c.height), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    let y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    y = Math.max(0, Math.min(255, (y - 40) * 1.5));
    d[i] = d[i + 1] = d[i + 2] = y;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export async function readScreenshot(file: File, onProgress?: (pct: number, label: string) => void): Promise<string> {
  const canvas = await preprocess(file);
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (m: { status: string; progress: number }) => onProgress?.(Math.round(m.progress * 100), m.status),
  });
  try {
    // Sparse-text mode suits game UIs (scattered labels and numbers) far better than the default page mode.
    await worker.setParameters({ tessedit_pageseg_mode: '11' as never });
    const { data } = await worker.recognize(canvas);
    return data.text;
  } finally {
    await worker.terminate();
  }
}
