# subtrack website

The one-page site at **subtrack.bernardyamoah.com**, and the place people download the Android APK while the app is not on the Play Store.

Plain HTML, CSS and a little JavaScript. No framework, no build dependencies. Hosted on Cloudflare Pages; the APK is served from an R2 bucket because Pages caps static files at 25 MB.

```
site/
  public/            the site as served
    index.html
    styles.css       Ink tokens and @font-face, light and dark via prefers-color-scheme
    app.js           reads downloads/latest.json, plays the hero and tile demos, the receipt switch
    fonts/           Geist (variable woff2) and Geist Mono, self-hosted
    _headers         content types and caching
    img/             screens exported from design/subtrack.pen, brand icons, mark, mascot
    downloads/       latest.json (committed) and the APK (never committed)
  functions/
    downloads/[[path]].js   Pages Function: streams *.apk from R2, else falls back to static
  scripts/
    pack-apk.sh      copies the release APK here and writes latest.json
    build.mjs        copies public/ to dist/ without the APK
  wrangler.toml      Pages project config and the R2 binding
```

## Local preview

```bash
npm run preview
```

Serves the static folder at http://localhost:4173. The download button points at `/downloads/subtrack-<version>.apk`, which resolves to the file in `public/downloads/` once you have run the pack script.

## Packing the APK

The APK is **not** in git (`public/downloads/*.apk` is ignored). It is copied in at deploy time:

```bash
./scripts/pack-apk.sh
```

This reads the version from `app/app.json`, copies `app/android/app/build/outputs/apk/release/app-release.apk` to `public/downloads/subtrack-<version>.apk` and writes `public/downloads/latest.json` with the version, size and sha256. The page reads that file to show the version and size next to the button.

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
./scripts/pack-apk.sh
node scripts/build.mjs
npx wrangler pages deploy dist --project-name subtrack-site
npx wrangler r2 object put subtrack-downloads/subtrack-<version>.apk --file public/downloads/subtrack-<version>.apk --content-type application/vnd.android.package-archive --remote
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

The page is designed first in `design/subtrack.pen` (frames **W01 to W04 Website · Ink**). Decisions are logged in `design/BRIEF.md` under "W · Website redesign: Ink". Screens in `public/img/screens/` are 2x exports of the K01 Home, K03 Insights and K02 Calendar frames, light and dark; re-export them when those screens change, under a new file name, because `/img/*` is served `immutable` for a year.

The "A quick look" phones (`px7b-*.png`) are captures of the running app (web build, 390 x 805 at 2x, with the status bar strip from the K01 export on top) composited into a Google Pixel 7 Obsidian frame from [MockUPhone](https://mockuphone.com/) (frame art by BRIX Templates), licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). To rebuild one: scale the screenshot to the frame's screen opening (1034 x 2253 at x 36, y 47 on the 1118 x 2361 frame) (72 px status strip plus the 1610 px capture, padded to 1700), lay it under the frame and save at 600 wide under a new name.
