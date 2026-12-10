# The December Hotel · giftspell.shop

A personal digital advent gift: an illustrated hotel with seven evenings.

## Layout
- `src/` — the pages as designed in Claude Design (`*.dc.html`). Edit these, then rebuild.
- `tools/build.py` — turns `src/` into the static site in `site/`.
- `site/` — what Cloudflare publishes (Workers static assets, see `wrangler.jsonc`; deploy command `npx wrangler deploy`).
  - `/` landing · `/create` order form · `/hotel` facade · `/hotel/day1…day10` rooms
  - `js/dc.js` — the small runtime that renders the pages
  - `a/` — images and videos; `_redirects` maps the design's `/_blob/<id>` paths onto them

## Build
```
python3 tools/build.py
```
