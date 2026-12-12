# Nablo

Engineering worksheets on your Mac. Nablo opens, edits and saves `.mcdx` files in the browser, without Windows or a virtual machine.

*Foi de calcul inginerești pe Mac. Nablo deschide, editează și salvează fișiere `.mcdx` în browser, fără Windows și fără mașină virtuală.*

## Use it

- Website: https://razvancioc.github.io/nablo/
- Offline backup: download [`nablo.html`](nablo.html) and open it in Safari, Chrome or Firefox. The whole app is that one file.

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
