# Stamped

A travel tracker with an interactive map and globe. Plain HTML, CSS and JavaScript, with no build step.

- `js/store.js` saved data and sync, `js/map.js` the map and globe, `js/app.js` everything else
- `data/` is generated from Natural Earth by `scripts/build-data.mjs`, then `scripts/build-flags.cjs`
- Run locally: `python3 -m http.server` in this folder, then open http://localhost:8000

## Offline app

Served from any static HTTPS site, such as GitHub Pages (Settings, Pages, deploy from the `main` branch, root folder), it installs to a phone's home screen and works offline through `sw.js`. Places are saved on that device only, unless sync is set up.

## Sync

Optional, through your own Firebase project (`js/cloud.js`). Put its web settings in `js/firebase-config.js` and publish `firestore.rules` in Firestore. Each account can reach only its own places. With `FIREBASE=null`, sync is off and nothing is uploaded.

After changing any file, raise `V` in `sw.js` so installed copies update.

Third-party licences are in `licenses/`.
