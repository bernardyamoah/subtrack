// Serves /downloads/* from the R2 bucket bound as DOWNLOADS.
// Cloudflare Pages caps static files at 25 MB and the APK is about 52 MB,
// so the APK lives in R2 and this function streams it on the same domain.
// Anything not in R2 (latest.json, local previews) falls through to the static folder.
export async function onRequestGet({ request, env, params }) {
  const key = Array.isArray(params.path) ? params.path.join('/') : params.path || '';

  if (env.DOWNLOADS && key.endsWith('.apk')) {
    const object = await env.DOWNLOADS.get(key);
    if (object) {
      const headers = new Headers();
      object.writeHttpMetadata(headers);
      headers.set('Content-Type', 'application/vnd.android.package-archive');
      headers.set('Content-Disposition', `attachment; filename="${key.split('/').pop()}"`);
      headers.set('Content-Length', String(object.size));
      headers.set('ETag', object.httpEtag);
      headers.set('Cache-Control', 'public, max-age=3600');
      return new Response(object.body, { headers });
    }
  }

  return env.ASSETS.fetch(request);
}
