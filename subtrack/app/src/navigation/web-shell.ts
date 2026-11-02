// The web build's platform layer, so it feels like an installed app on a phone rather than
// a page. Runs once at startup (Expo's "single" web output has no +html shell to put this in).
// Each rule is here for a reason; see the comments. No-op on Android/iOS.

const css = `
/* No grey/blue flash on tap: every control has its own press feedback (PressCard, :active). */
html { -webkit-tap-highlight-color: transparent; -webkit-text-size-adjust: 100%; }
/* It's an app with its own scroll areas and drag-down sheets: no pull-to-refresh or page rubber band. */
html, body { overscroll-behavior: none; }
/* Controls fire on tap without the double-tap-zoom wait, and long-press doesn't select their labels.
   Content text stays selectable. */
[role="button"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], [role="menuitem"], [role="link"], button, a {
  touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
}
/* iOS zooms into any input under 16px and doesn't zoom back. */
input, textarea, select { font-size: max(16px, 1em); }
/* Text fields sit inside their own drawn field (and show the caret when focused): the browser's
   focus ring would draw a second box over it, offset from the field's edge. */
input, textarea { outline: none; }
`;

function upsertMeta(name: string, content: string, media?: string) {
  const sel = `meta[name="${name}"]${media ? `[media="${media}"]` : ''}`;
  let m = document.head.querySelector<HTMLMetaElement>(sel);
  if (!m) {
    m = document.createElement('meta');
    m.name = name;
    if (media) m.media = media;
    document.head.appendChild(m);
  }
  m.content = content;
}

if (process.env.EXPO_OS === 'web' && typeof document !== 'undefined') {
  // Paint under the notch and home indicator; content pads itself with the safe-area insets.
  // Never disable zoom: inputs are 16px instead. The keyboard resizes the layout on Android Chrome.
  upsertMeta('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content');
  upsertMeta('color-scheme', 'light dark');
  const style = document.createElement('style');
  style.setAttribute('data-subtrack', 'shell');
  style.textContent = css;
  document.head.appendChild(style);
}

/** Status bar / browser chrome colour: follows the app's own theme (it can differ from the OS setting). */
export function setThemeColor(color: string) {
  if (process.env.EXPO_OS !== 'web' || typeof document === 'undefined') return;
  upsertMeta('theme-color', color);
}
