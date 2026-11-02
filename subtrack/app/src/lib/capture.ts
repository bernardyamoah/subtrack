import { captureRef } from 'react-native-view-shot';

const web = process.env.EXPO_OS === 'web';
// Shared pictures are looked at on bigger screens than they were made on: draw them at least 3× on web.
const SCALE = 3;

/**
 * A view as a PNG that keeps its transparency, so a sticker saves without a page behind it.
 * Phone: a temp file at the screen's density. Web: a data URI drawn at 3× (or the screen's ratio, if higher).
 */
export async function capturePng(view: unknown): Promise<string> {
  if (web) {
    // view-shot's web path paints a white page behind the view; html2canvas-pro is called directly to keep it clear.
    const { default: html2canvas } = await import('html2canvas-pro');
    const canvas = await html2canvas(view as HTMLElement, { backgroundColor: null, useCORS: true, scale: Math.max(SCALE, window.devicePixelRatio || 1) });
    return canvas.toDataURL('image/png');
  }
  return captureRef(view as never, { format: 'png', quality: 1, result: 'tmpfile' });
}
