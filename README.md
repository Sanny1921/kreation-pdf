# KREATION PDF Studio

A small web tool: photos to one PDF, PDFs merged into one PDF, with the KREATION watermark stamped on every page.
Everything runs in the browser, so there is no server, no database and nothing to keep alive.

## Files

- `index.html` — the page
- `styles.css` — layout and design
- `app.js` — file handling, PDF building, watermark stamping
- `config.js` — **settings: the watermark text, opacity, angle and size live here**
- `pdf-lib.min.js` — pdf-lib, bundled so the tool works offline and does not depend on a CDN

## Changing the watermark

Open `config.js` and edit `KREATION_PDF_CONFIG.watermark`:

```js
watermark: {
  text: 'KREATION',   // the default mark
  angle: 45,          // diagonal
  sizeRatio: 0.095,   // text size against the page's shorter side
  dark:  { color: [0.32, 0.32, 0.32], opacity: 0.12 },  // shows on light pages
  light: { color: [1, 1, 1], opacity: 0.2 }             // shows on dark photos
}
```

The page also has a watermark text box, so a one-off different mark can be typed without touching the code.

## Local preview

Open `index.html` in a browser, or serve the folder:

```
python3 -m http.server 8000
```

## Hosting

Deployed on Antideploy as a static site. Redeploy with:

```
tar czf - --exclude=.git . |
  curl -X POST "https://antideploy.com/api/v1/deploy?applicationId=<id>" \
    -H "Authorization: Bearer $ANTIDEPLOY_KEY" -F "archive=@-"
```
