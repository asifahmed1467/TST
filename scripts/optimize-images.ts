// raw-photos/<slug>.(jpg|jpeg|png|webp|avif|heic) -> public/players/<slug>.webp (800x1200, cover)
// Cut-outs: name the file <slug>.cutout.png (or any PNG with real alpha) -> alpha is preserved
// and written as public/players/<slug>.png + <slug>.webp (set `photoCutout: true` in players.ts).
// Usage: npm run optimize-images [-- --force]
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(import.meta.dirname, '..');
const SRC = join(ROOT, 'raw-photos');
const OUT = join(ROOT, 'public', 'players');
const W = 800;
const H = 1200;
const EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.tif', '.tiff']);
const force = process.argv.includes('--force');

const slugRe = /^[a-z0-9]+(-[a-z0-9]+)*$/;

async function main() {
  if (!existsSync(SRC)) {
    console.log(`optimize-images: no raw-photos/ directory, nothing to do.`);
    return;
  }
  mkdirSync(OUT, { recursive: true });
  const files = readdirSync(SRC).filter((f) => EXT.has(extname(f).toLowerCase()));
  if (files.length === 0) {
    console.log('optimize-images: raw-photos/ is empty, nothing to do.');
    return;
  }

  let done = 0;
  let skipped = 0;
  for (const file of files) {
    const ext = extname(file);
    let slug = basename(file, ext);
    const cutoutHint = /\.cutout$/i.test(slug);
    slug = slug.replace(/\.cutout$/i, '');
    if (!slugRe.test(slug)) {
      console.warn(`  ! skip "${file}": file name must be a lowercase url-safe slug (e.g. "mohib-khan.jpg")`);
      skipped++;
      continue;
    }
    const input = join(SRC, file);
    const webpOut = join(OUT, `${slug}.webp`);
    if (!force && existsSync(webpOut) && statSync(webpOut).mtimeMs >= statSync(input).mtimeMs) {
      skipped++;
      continue;
    }

    const img = sharp(input, { failOn: 'none' }).rotate(); // honour EXIF orientation
    const meta = await img.metadata();
    const hasAlpha = Boolean(meta.hasAlpha);
    const isCutout = cutoutHint || (extname(file).toLowerCase() === '.png' && hasAlpha && (await alphaIsUsed(input)));

    if (isCutout) {
      // keep transparency: contain-free cover with transparent background, no flatten
      const base = () =>
        sharp(input, { failOn: 'none' })
          .rotate()
          .resize(W, H, { fit: 'cover', position: 'attention', background: { r: 0, g: 0, b: 0, alpha: 0 } });
      await base().png({ compressionLevel: 9, palette: true, quality: 90 }).toFile(join(OUT, `${slug}.png`));
      await base().webp({ quality: 86, alphaQuality: 100, effort: 5 }).toFile(webpOut);
      console.log(`  + ${slug}  (cut-out, alpha kept) -> .png + .webp`);
    } else {
      // Low-res sources get a stronger lanczos3 upscale + unsharp pass so they don't look soft.
      const up = Math.max(W / (meta.width ?? W), H / (meta.height ?? H));
      const sharpen = up > 1.6 ? { sigma: 1.4, m1: 1.2, m2: 2.4 } : up > 1.1 ? { sigma: 1.0, m1: 1.0, m2: 1.8 } : { sigma: 0.7, m1: 0.8, m2: 1.2 };
      await img
        .resize(W, H, { fit: 'cover', position: 'attention', kernel: 'lanczos3' })
        .flatten({ background: '#0a0612' })
        .sharpen(sharpen)
        .webp({ quality: 88, effort: 5 })
        .toFile(webpOut);
      console.log(`  + ${slug}  -> .webp ${W}x${H}`);
    }
    done++;
  }
  console.log(`optimize-images: ${done} written, ${skipped} skipped.`);
}

/** True if any pixel is meaningfully transparent (alpha channel isn't just fully opaque). */
async function alphaIsUsed(input: string): Promise<boolean> {
  const { channels } = await sharp(input).stats();
  const a = channels[channels.length - 1];
  return channels.length === 4 && a.min < 250;
}

main().catch((e) => {
  console.error('optimize-images failed:', e);
  process.exit(1);
});
