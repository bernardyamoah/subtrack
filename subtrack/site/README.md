# subtrack website

The one-page site at **subtrack.bernardyamoah.com**, and the place people download the Android APK while the app is not on the Play Store.

Vite, React 19 and TypeScript, prerendered to static HTML and hydrated. Hosted on Cloudflare Pages; the APK is served from an R2 bucket because Pages caps static files at 25 MB.

```
site/
  index.html           head: metadata, analytics, the script that readies the radar scan
  src/
    App.tsx            the page, section by section
    Finder.tsx         the radar, the payments round the hero and the search window
    useScan.ts         the first sweep: payments fly from the radar into the list
    scan.ts            search, totals and scan order, tested in scan.test.ts
    Printer.tsx        the receipt printer
    data.ts            sample payments, marker positions, questions
    index.css          all styles
    react-bits/        Radar and LightRays from React Bits, with their licence. Radar has an added onSweep prop.
  public/              copied as is: images, _headers, downloads/latest.json (the APK is never committed)
  functions/
    downloads/[[path]].js   Pages Function: streams *.apk from R2, else falls back to static
  scripts/
    pack-apk.sh        copies the release APK here and writes latest.json
    build.mjs          copies public/ to dist/ without the APK, before Vite adds the page
    prerender.mjs      writes the rendered page into dist/index.html and checks it
    serve.mjs          serves dist/ locally
  wrangler.toml        Pages project config and the R2 binding
```

The version and download link come from `public/downloads/latest.json` at build time, so the page has to be rebuilt after packing. `npm run deploy` does both.

## Local preview

```bash
npm install
npm run build
npm run preview
```

Serves `dist/` at http://localhost:4173. The APK comes from `public/downloads/` once you have run the pack script. `npm test` runs the logic tests.

## Packing the APK

The APK is **not** in git (`public/downloads/*.apk` is ignored). It is copied in at deploy time:

```bash
./scripts/pack-apk.sh
```

This reads the version from `app/app.json`, copies `app/android/app/build/outputs/apk/release/app-release.apk` to `public/downloads/subtrack-<version>.apk` and writes `public/downloads/latest.json` with the version, size and sha256. The build reads that file for the download links and the version in the footer.

Build the APK first if it is stale:

```bash
cd ../app/android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

## First-time Cloudflare setup

Everything here needs your Cloudflare account. Run these once from `subtrack/site/`.

1. Log in:

```bash
npx wrangler login
```

2. Create the Pages project (direct upload, no git integration):

```bash
npx wrangler pages project create subtrack-site --production-branch main
```

3. Create the R2 bucket that holds the APK:

```bash
npx wrangler r2 bucket create subtrack-downloads
```

The binding `DOWNLOADS` in `wrangler.toml` connects the bucket to the Pages Function. For a direct-upload project, also add it in the dashboard the first time: **Workers & Pages → subtrack-site → Settings → Bindings → Add → R2 bucket**, variable name `DOWNLOADS`, bucket `subtrack-downloads`.

4. Point the domain. In the Cloudflare dashboard: **Workers & Pages → subtrack-site → Custom domains → Set up a custom domain → `subtrack.bernardyamoah.com`**. Because `bernardyamoah.com` is already on Cloudflare, it adds the DNS record for you. If you prefer to do it by hand, add to the DNS for `bernardyamoah.com`:

| Type  | Name       | Target                      | Proxy |
|-------|------------|-----------------------------|-------|
| CNAME | `subtrack` | `subtrack-site.pages.dev`   | on    |

Then still add the custom domain in the Pages project so the certificate is issued.

## Deploying

```bash
npm run deploy
```

That runs, in order:

```bash
npm run pack
npm run build
npx wrangler pages deploy dist --project-name subtrack-site --branch main --commit-dirty=true
npx wrangler r2 object put subtrack-downloads/subtrack-<version>.apk --file public/downloads/subtrack-<version>.apk --content-type application/vnd.android.package-archive --remote
```

For a change to the page only, with no new APK:

```bash
npm run deploy:page
```

The site is live at the `*.pages.dev` URL straight away and at `subtrack.bernardyamoah.com` once the custom domain is set up. Check the download after each deploy:

```bash
curl -sI https://subtrack.bernardyamoah.com/downloads/subtrack-1.0.0.apk | head -5
```

## Releasing a new version

1. Bump `expo.version` (and `android.versionCode`) in `app/app.json`.
2. Build the release APK.
3. `npm run deploy`. The new `latest.json` points the button at the new file; the old APK can be removed from R2 with `npx wrangler r2 object delete subtrack-downloads/subtrack-<old>.apk --remote`.

## Design

The page is dark only. App screens are `public/img/screens/ray-*.webp`. `/img/*` is served `immutable` for a year, so give a changed image a new file name.

`px7b-*-light.png`, `og-ink.png` and `mark-glyph-dark.png` are not used by this page but are kept because their URLs are public. The `px7b` phone frames are from [MockUPhone](https://mockuphone.com/) (frame art by BRIX Templates), licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
