/* KREATION PDF Studio — settings.
   The watermark lives here. Change it once and every PDF this tool makes uses it. */
window.KREATION_PDF_CONFIG = {
  watermark: {
    text: 'KREATION',       // default mark, editable on the page
    angle: 45,              // diagonal, in degrees
    sizeRatio: 0.095,       // text size as a share of the page's shorter side
    minSize: 22,
    // Two passes, so the mark shows on white pages and on dark photos alike.
    dark: { color: [0.32, 0.32, 0.32], opacity: 0.12 },   // visible on light pages
    light: { color: [1, 1, 1], opacity: 0.2 }             // visible on dark photos
  },
  filters: {
    default: 'original',       // one of: original, scan, gray, enhance
    maxSide: 2000,             // filtered pages are capped to this longest side before filtering
    // Scan: divide the page by a blurred estimate of the paper tone, then stretch.
    // blackPoint/whitePoint are on the divided scale: 1.0 is the paper itself.
    scan: {
      gridCells: 420,          // the paper-tone grid is at most this many cells on its long side
      closingRadius: 2,        // closing kernel, in grid cells: must be wider than a pen stroke
      smoothRadius: 1,         // light blur of the tone map, in grid cells
      blackPoint: 0.55,        // divided value mapped to black (the ink)
      whitePoint: 0.97,        // divided value mapped to white (the paper)
      gamma: 0.92,             // below 1 keeps the ink a touch fuller
      darkFloor: 0.35,         // tone map this far below the paper is off the page: left white
      chroma: 0.3,             // how much of the ink's colour survives (0 = neutral)
      sharpen: 0.35            // unsharp amount, 0 turns it off
    },
    enhance: { contrast: 1.26, sharpen: 0.85 },
    previewMaxSide: 640        // size of the live preview
  },
  pageSize: { a4Width: 595.28, a4Height: 841.89 }, // A4 in points
  margin: 18,               // gap between photo and page edge
  imageMaxSide: 2800,       // photos are resized to this longest side before embedding
  imageQuality: 0.92,       // JPEG quality for that resize
  filenamePrefix: 'kreation'
};
