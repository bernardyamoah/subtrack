import { Directory, File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';

import ShareFiles from '@/modules/share-files';
import { capturePng } from '@/lib/capture';

// Saving and sharing a receipt image, from wherever it is shared: the share sheet, the day slip and Export.
// The view is captured as it is drawn (lib/capture.ts), so the preview is exactly what is saved. A long receipt
// is several page views (K64), saved and shared together.

const web = process.env.EXPO_OS === 'web';

/** Web: a file download. */
export function download(name: string, href: string) {
  const a = Object.assign(document.createElement('a'), { href, download: name });
  a.click();
}

/** Settings → Wipe data: the receipt images left in the cache by sharing. */
export function wipeReceipts() {
  if (web) return;
  const dir = new Directory(Paths.cache, 'receipts');
  if (dir.exists) dir.delete();
}

/** A receipt view as a PNG: a temp file on the phone, a data URI on the web. */
export const captureReceipt = (view: unknown) => capturePng(view);

/**
 * Phone: the capture, moved to a cache file with our own name ("subtrack-spending-2026-11-1.png"), so Photos and
 * the apps it is shared to see that name, not view-shot's "ReactNative-snapshot-image…". Web: the data URI.
 */
async function captureNamed(view: unknown, file: string) {
  const uri = await captureReceipt(view);
  if (web) return uri;
  try {
    const dir = new Directory(Paths.cache, 'receipts');
    dir.create({ idempotent: true, intermediates: true });
    const named = new File(dir, file);
    if (named.exists) named.delete();
    new File(uri).moveSync(named);
    return named.uri;
  } catch {
    // The name is a nicety: a failed move still saves the image under view-shot's name.
    return uri;
  }
}

/**
 * Saves receipt views to the photo library (Photos on the phone, a download each on the web). Asks for access
 * once for the lot. Returns how many were saved, or null when access was refused.
 */
export async function saveReceipts(items: { view: unknown; file: string }[]): Promise<number | null> {
  if (!web) {
    const { granted } = await MediaLibrary.requestPermissionsAsync(true);
    if (!granted) return null;
  }
  let saved = 0;
  for (const { view, file } of items) {
    if (!view) continue;
    const uri = await captureNamed(view, file);
    if (web) download(file, uri);
    else await MediaLibrary.Asset.create(uri);
    saved++;
  }
  return saved;
}

/**
 * Opens the share sheet with every page of a receipt in one go. The phone sends one page through expo-sharing and
 * several through the local share-files module (one ACTION_SEND_MULTIPLE intent). The web shares the files where
 * the browser can, and downloads each where it can't.
 */
export async function shareReceipts(items: { view: unknown; file: string }[], title = 'Your subtrack receipt') {
  const pages = items.filter((x) => !!x.view);
  if (!pages.length) return;
  const uris: string[] = [];
  for (const { view, file } of pages) uris.push(await captureNamed(view, file));
  if (!web) {
    if (uris.length > 1 && ShareFiles) {
      await ShareFiles.shareImages(uris, title);
      return;
    }
    // One page, or a build without the module: expo-sharing, one file at a time.
    for (const uri of uris) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: title });
    return;
  }
  try {
    const files = await Promise.all(uris.map(async (uri, i) => new File_([await (await fetch(uri)).blob()], pages[i].file, { type: 'image/png' })));
    if (navigator.canShare?.({ files })) {
      await navigator.share({ files, title });
      return;
    }
  } catch (e) {
    // The person closed the browser's share sheet: nothing to fall back to.
    if (e instanceof Error && e.name === 'AbortError') return;
  }
  uris.forEach((uri, i) => download(pages[i].file, uri));
}

/** Opens the share sheet with one receipt image. */
export async function shareReceipt(view: unknown, file: string, title = 'Your subtrack receipt') {
  await shareReceipts([{ view, file }], title);
}

// The browser's File, under another name: expo-file-system's File is imported above.
const File_ = globalThis.File;
