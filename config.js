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
  pageSize: { a4Width: 595.28, a4Height: 841.89 }, // A4 in points
  margin: 18,               // gap between photo and page edge
  imageMaxSide: 2800,       // photos are resized to this longest side before embedding
  imageQuality: 0.92,       // JPEG quality for that resize
  filenamePrefix: 'kreation'
};
