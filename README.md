# Nablo

Engineering worksheets on your Mac. Nablo opens, edits and saves `.mcdx` files in the browser, without Windows or a virtual machine.

*Foi de calcul inginerești pe Mac. Nablo deschide, editează și salvează fișiere `.mcdx` în browser, fără Windows și fără mașină virtuală.*

## Use it

- Website: https://razvancioc.github.io/nablo/
- Offline backup: download [`nablo.html`](nablo.html) and open it in Safari, Chrome or Firefox. The whole app is that one file.

## Install it in the Dock (Mac)

**Safari** (macOS Sonoma or newer)
1. Open https://razvancioc.github.io/nablo/app/
2. Choose **File → Add to Dock** and click **Add**.

Nablo then shows up in the Dock and Launchpad with its own icon and opens in its own window.

**Chrome:** open the same address and click the install icon on the right of the address bar.

If the icon looks wrong, remove the app from the Dock, open `https://razvancioc.github.io/nablo/app/?v=2` and add it again. Safari may be showing an older copy of the page.

## Instalare în Dock (Mac)

**Safari** (macOS Sonoma sau mai nou)
1. Deschide https://razvancioc.github.io/nablo/app/
2. Alege **Fișier → Adaugă în Dock** și apasă **Adaugă**.

Nablo apare în Dock și în Launchpad cu iconița lui și se deschide în fereastra lui.

**Chrome:** deschide aceeași adresă și apasă iconița de instalare din dreapta barei de adrese.

Dacă nu apare iconița corectă, scoate aplicația din Dock, deschide `https://razvancioc.github.io/nablo/app/?v=2` și adaug-o din nou. Safari poate afișa o copie mai veche a paginii.

## Repository layout

| Folder | What it holds |
|---|---|
| `docs/` | The public website. `docs/index.html` is the landing page, `docs/app/` the app, `docs/about/` licenses. |
| `app/src/` | App source: `core.js` (calculation engine), `mcdx.js` (file format), `app.js` (interface), `i18n.js` (English). |
| `nablo.html` | Built single-file app, same as `docs/app/index.html`. |

Build the app with `cd app && npm install && node build.js`, then copy `dist/index.html` to `docs/app/index.html` and `nablo.html`.

## Deploy (Cloudflare Pages)

Connect this repository in Cloudflare Pages, leave the build command empty and set the output directory to `docs`.

## Legal

Nablo is an independent project. Mathcad is a registered trademark of PTC Inc. Nablo is not affiliated with, sponsored or endorsed by PTC. The `.mcdx` format is supported only for compatibility. Third-party libraries and their licenses are listed in `docs/about/`.
