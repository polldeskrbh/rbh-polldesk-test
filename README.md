# RBH Poll Desk — app (GitHub Pages)

This folder is the app people open. It has no Google banner, can be installed on a phone,
and lets officers work offline. All data stays in your Google Sheet; the Apps Script project
is only the data service.

```
index.html            the page
config.js             ← the only file you normally edit (SCRIPT_URL, TEST badge)
sw.js                 keeps the app on the phone for offline use (raise VERSION after any change)
manifest.webmanifest  name and icon when installed
css/styles.css        look
js/api.js             the only code that talks to Google
js/store.js           what is kept on the phone (officers only)
js/sync.js            the outbox: saves offline, sends when online
js/app.js             sign-in, menu, network bar
js/views/*.js         one file per screen
```

## Put it on GitHub Pages (TEST)
1. Back end first: update the TEST Apps Script project with the files in `apps-script/` (see its SETUP_STEPS.md),
   then **Deploy → Manage deployments → Edit → New version**. Copy the **Web app URL** (ends in `/exec`).
2. Sign in to github.com → **New repository** → name `rbh-polldesk-test` → **Public** → Create.
3. **Add file → Upload files** → drag in everything from this folder (keep the `css`, `js`, `icons` folders) → **Commit**.
4. Open `config.js` on GitHub → pencil (Edit) → paste your Web app URL into `SCRIPT_URL` → **Commit**.
5. **Settings → Pages** → Source: *Deploy from a branch* → Branch: `main`, folder `/ (root)` → Save.
   After a minute the link appears: `https://<your-username>.github.io/rbh-polldesk-test/`.
6. Put that link into `FRONTEND_URL` in the TEST `Config.gs` (one line), save. No redeploy needed for that.

The repository is public: that is fine, because it holds no PINs, keys or data — only the screens.
Never put a PIN, a Sheet link or a list of officers in this folder.

## Install on a phone
Open the link in Chrome → menu ⋮ → **Add to Home screen / Install app**. Officers should sign in once
where there is network; after that the app opens and works offline.

## How offline works (tell the officers)
- Sign in once with network. The app then keeps your polling stations on the phone for **7 days**.
- In a shadow area: open the app, choose the PS, **Take field reading** → **Get my position** (GPS needs no
  mobile network, only open sky) → mark the network → **Save reading**. It says *Saved on this phone*.
- When you reach network, **open the app**: it sends everything by itself (also every minute while open, and
  with **Send now**). The bar at the top shows *N waiting to send* → *all sent*.
- Waiting items stay on the phone even if the app is closed or the phone restarts. Do not clear Chrome's
  data for the site while items are waiting.
- If the sign-in has ended (after 7 days, PIN reset or the officer was disabled), the app asks to sign in
  again and then sends what is waiting. Items saved by one officer are only ever sent by that officer.
- Phones send only while the app is open; Chrome does not send in the background.

## Changing the app later
Edit the file on GitHub (or upload the new one), then raise `VERSION` in `sw.js` (e.g. `rbh-1` → `rbh-2`).

Phones show **A new version of the app is ready → Reload** the next time they open it with network.

## LIVE
Make a second repository `rbh-polldesk-live` with the same files; its `config.js` points to the LIVE
Apps Script URL and has `ENV: ''`. Change LIVE only after the change worked on TEST.
