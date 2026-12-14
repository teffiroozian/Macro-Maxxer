import { readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// Read public assets directly where they are on disk (local builds, where the
// share images are prerendered). On Vercel the function doesn't carry menu
// photos (1,900+ of them would pass the 250 MB function limit), so a
// revalidation there loads the photo from the site's own static files.
// Decode photography before handing it to Satori so corrupt/unsupported images
// take the same placeholder path as missing images. Remote requests are bounded.
// This deployment's public address on Vercel: the production domain for
// production (preview deployment URLs can sit behind Vercel's login), else the
// deployment's own URL. Undefined off Vercel.
function ownSiteUrl(): string | undefined {
  const host = process.env.VERCEL_ENV === 'production' ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_URL;
  return host ? `https://${host}` : undefined;
}

async function fetchBytes(url: URL): Promise<Buffer> {
  const response = await fetch(url, { signal: AbortSignal.timeout(4000), next: { revalidate: 86400 } });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return Buffer.from(await response.arrayBuffer());
}

export async function loadOgImage(src?: string): Promise<string | undefined> {
  if (!src) return undefined;
  try {
    let bytes: Buffer;
    if (src.startsWith('/') && !src.startsWith('//')) {
      // Built from a value the build can't see, so file tracing doesn't copy
      // every menu photo into each function that imports this file.
      const root = [process.cwd(), 'public'].join(path.sep);
      const file = path.resolve(root, src.slice(1));
      if (!file.startsWith(`${root}${path.sep}`)) return undefined;
      const local = await readFile(file).catch(() => undefined);
      const site = local ? undefined : ownSiteUrl();
      if (!local && !site) return undefined;
      bytes = local ?? await fetchBytes(new URL(file.slice(root.length).split(path.sep).join('/'), site));
    } else {
      const url = new URL(src);
      if (url.protocol !== 'https:') return undefined;
      bytes = await fetchBytes(url);
    }
    const png = await sharp(bytes, { limitInputPixels: 20_000_000 }).resize(800, 500, { fit: 'inside', withoutEnlargement: true }).png().toBuffer();
    return `data:image/png;base64,${png.toString('base64')}`;
  } catch {
    return undefined;
  }
}

export async function loadOgFonts() {
  const [regular, bold, heading] = await Promise.all([
    readFile(path.join(process.cwd(), 'public/fonts/Outfit-Regular.ttf')),
    readFile(path.join(process.cwd(), 'public/fonts/Outfit-Bold.ttf')),
    readFile(path.join(process.cwd(), 'public/fonts/Unbounded-Bold.ttf')),
  ]);
  return [
    { name: 'Outfit', data: regular, weight: 400 as const, style: 'normal' as const },
    { name: 'Outfit', data: bold, weight: 700 as const, style: 'normal' as const },
    { name: 'Unbounded', data: heading, weight: 700 as const, style: 'normal' as const },
  ];
}
