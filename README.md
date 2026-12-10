# The December Hotel · giftspell.shop

A personal digital advent gift: an illustrated hotel with seven evenings.

## Layout
- `src/` — the pages as designed in Claude Design (`*.dc.html`). Edit these, then rebuild.
- `tools/build.py` — turns `src/` into the static site in `site/`.
- `site/` — what Vercel publishes.
  - `/` landing · `/create` order form · `/hotel` facade · `/hotel/day1…day10` rooms
  - `js/dc.js` — the small runtime that renders the pages
  - `_blob/` — images and videos
- `vercel.json` — hosting config (clean URLs, content types for `_blob`).

## Build
```
python3 tools/build.py
```
