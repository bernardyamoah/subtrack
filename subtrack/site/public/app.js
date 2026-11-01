// Reads /downloads/latest.json and fills in the version, size and link.
// The HTML already carries a working fallback link, so the page works without this.
(async () => {
  try {
    const res = await fetch('/downloads/latest.json', { cache: 'no-cache' });
    if (!res.ok) return;
    const info = await res.json();
    const mb = Math.round(info.size / 1024 / 1024);
    const line = `Free · v${info.version} · ${mb} MB APK · Android ${info.minAndroid || '7'} and up`;

    for (const id of ['download-btn', 'download-btn-2']) {
      const a = document.getElementById(id);
      if (a && info.url) {
        a.href = info.url;
        a.setAttribute('download', info.file || '');
      }
    }
    const v1 = document.getElementById('version-line');
    if (v1) v1.textContent = line;
    const v2 = document.getElementById('version-line-2');
    if (v2) v2.textContent = `v${info.version} · ${mb} MB · Android ${info.minAndroid || '7'} and up`;

    const sha = document.getElementById('sha-line');
    if (sha && info.sha256) {
      sha.hidden = false;
      sha.innerHTML = `sha256 <code>${info.sha256}</code>`;
    }
  } catch (_) {
    // Keep the static fallback.
  }
})();

// Reveal sections once as they scroll into view. Without IntersectionObserver everything is simply visible.
(() => {
  const items = document.querySelectorAll('[data-reveal]');
  if (!('IntersectionObserver' in window)) { document.documentElement.classList.add('no-observer'); return; }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.1 });
  items.forEach((el) => io.observe(el));
})();
