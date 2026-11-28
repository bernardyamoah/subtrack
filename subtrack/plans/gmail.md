# Gmail receipts

Read receipt emails on the phone, the same way texts are read. Nothing leaves the device.

## Google Cloud setup (done 2026-11-01)

- Project: `subtrack` (ID `subtrack-513416`), owned by bernardyamoah2016@gmail.com
- Gmail API: enabled
- Google Auth Platform: app name subtrack, audience External, publishing status **Testing**
- Test users: bernardyamoah2016@gmail.com (up to 100 allowed)
- Scope: `https://www.googleapis.com/auth/gmail.readonly` (restricted)
- Android OAuth client "subtrack Android"
  - Client ID: `1048991410264-6v6g93ugs03gdagg1dijnru8kku3u032.apps.googleusercontent.com`
  - Package: `app.pasqo.subtrack`
  - SHA-1: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25` (the debug keystore, which also signs the current release APK)

## Limits while in Testing

- Only listed test users can sign in, and they see an "unverified app" warning first.
- Sign-in lasts 7 days, then the user has to sign in again.
- Going public needs Google's restricted-scope verification; whether the CASA audit is needed for an on-device-only app is still unclear.
- A Play release signed with a different key needs a second Android client with that key's SHA-1.

## Built (1 Nov 2026)

- Sign-in: `@react-native-google-signin/google-signin` 17 (`data/gmail-auth.android.ts`). Its Expo plugin is left out of app.json: it wants Firebase or an iOS client, and Android needs neither (autolinking is enough). The web preview uses a stand-in account and `data/sample-email.ts`.
- Reader (`data/gmail.ts`): Gmail REST from the phone, last year, newest 400 matches of a receipt search that skips the Social and Promotions tabs. Bodies are read in memory for the amount, shop and date, then dropped.
- Parser (`domain/email-parser.ts`): known senders by domain map to the same statement names as the texts; Google receipts are named by product; Bolt/Uber/Glovo count only their memberships; refunds, failures, reminders and offers are skipped; "yearly / 12 months" marks a yearly plan.
- Duplicates: a plan the texts found, or that you already track some other way, isn't added again from Gmail.
- Checks on its own every 6 hours when the app opens; Settings → Gmail has Check now, per-service switches, Disconnect, and Sign in again when Google signs you out.
- Gmail receipts add subscriptions only, not spending-log entries (the card alerts already cover those charges).

## Several accounts (1 Nov 2026)

- The sign-in library holds one account, so it's only used to say yes (it signs out of its last account first, so Google's picker always shows). Tokens for each account come from Android's account manager through a small local module, `modules/gmail-token` (`GoogleAuthUtil.getToken`); a NEED_SIGN_IN error marks just that account signed out.
- Store `subtrack.gmail` v1: `accounts: { email, signedOut, lastCheckedAt }[]` (v0's single account migrates).
- Removing an account revokes its token with Google. Every extra account must be added as a test user in Google Cloud while the app is in Testing.
- Fixed on the way: the app coming back from Google's sign-in started a second token request while the first was running, and the library turned it down; requests for an account now share one, and only a real "sign in required" marks it signed out.
