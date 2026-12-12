/* KREATION PDF Studio — all processing happens in the browser. */
(function () {
  'use strict';

  var CFG = window.KREATION_PDF_CONFIG;
  var PDFLib = null;
  var PDFDocument = null;
  var StandardFonts = null;
  var rgb = null;
  var degrees = null;

  // pdf-lib comes from a CDN; if that host is unreachable, load the spare copy before building.
  function ensurePdfLib() {
    if (window.PDFLib) {
      bindPdfLib();
      return Promise.resolve();
    }
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = 'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js';
      script.onload = function () {
        if (window.PDFLib) { bindPdfLib(); resolve(); }
        else reject(new Error('The PDF engine could not be loaded. Check the connection and try again.'));
      };
      script.onerror = function () {
        reject(new Error('The PDF engine could not be loaded. Check the connection and try again.'));
      };
      document.head.appendChild(script);
    });
  }

  function bindPdfLib() {
    PDFLib = window.PDFLib;
    PDFDocument = PDFLib.PDFDocument;
    StandardFonts = PDFLib.StandardFonts;
    rgb = PDFLib.rgb;
    degrees = PDFLib.degrees;
  }

  var ICON = {
    up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5"/><path d="M6.5 10.5L12 5l5.5 5.5"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M6.5 13.5L12 19l5.5-5.5"/></svg>',
    remove: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    doc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/></svg>'
  };

  var COPY = {
    images: {
      dropTitle: 'Add photos',
      dropHint: 'JPG, PNG or any photo your browser can open. Tap to choose, or drop them here.',
      choose: 'Choose photos',
      accept: 'image/*',
      create: 'Create watermarked PDF',
      empty: 'Add at least one photo to build a PDF.',
      unit: 'photo'
    },
    pdfs: {
      dropTitle: 'Add PDF files',
      dropHint: 'Pick one or more PDFs. Their pages are combined in the order you set, then watermarked.',
      choose: 'Choose PDFs',
      accept: 'application/pdf,.pdf',
      create: 'Merge into one PDF',
      empty: 'Add at least one PDF to merge.',
      unit: 'PDF'
    }
  };

  var state = {
    mode: 'images',
    lists: { images: [], pdfs: [] },
    busy: false,
    result: null
  };

  var seq = 0;
  var el = {
    tabs: Array.prototype.slice.call(document.querySelectorAll('.seg-btn')),
    drop: document.getElementById('drop'),
    dropTitle: document.getElementById('dropTitle'),
    dropHint: document.getElementById('dropHint'),
    chooseBtn: document.getElementById('chooseBtn'),
    fileInput: document.getElementById('fileInput'),
    list: document.getElementById('list'),
    listFoot: document.getElementById('listFoot'),
    listMeta: document.getElementById('listMeta'),
    clearBtn: document.getElementById('clearBtn'),
    wmText: document.getElementById('wmText'),
    createBtn: document.getElementById('createBtn'),
    progress: document.getElementById('progress'),
    progressFill: document.getElementById('progressFill'),
    progressText: document.getElementById('progressText'),
    result: document.getElementById('result'),
    resultMeta: document.getElementById('resultMeta'),
    downloadBtn: document.getElementById('downloadBtn'),
    openBtn: document.getElementById('openBtn'),
    alert: document.getElementById('alert')
  };

  /* ---------- helpers ---------- */

  function nextFrame() {
    return new Promise(function (resolve) { setTimeout(resolve, 0); });
  }

  function fmtSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function showAlert(message) {
    el.alert.textContent = message;
    el.alert.hidden = false;
  }

  function hideAlert() {
    el.alert.hidden = true;
    el.alert.textContent = '';
  }

  function setProgress(ratio, text) {
    el.progress.hidden = false;
    el.progressFill.style.width = Math.max(0, Math.min(100, Math.round(ratio * 100))) + '%';
    el.progressText.textContent = text || '';
  }

  function hideProgress() {
    el.progress.hidden = true;
    el.progressFill.style.width = '0%';
    el.progressText.textContent = '';
  }

  function setBusy(busy) {
    state.busy = busy;
    el.createBtn.disabled = busy || currentList().length === 0;
    el.createBtn.textContent = busy ? 'Working…' : COPY[state.mode].create;
    el.chooseBtn.disabled = busy;
    el.fileInput.disabled = busy;
  }

  function currentList() {
    return state.lists[state.mode];
  }

  /* ---------- mode + list rendering ---------- */

  function setMode(mode) {
    if (state.busy || mode === state.mode) return;
    state.mode = mode;
    var copy = COPY[mode];
    el.tabs.forEach(function (btn) {
      var on = btn.dataset.mode === mode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    el.dropTitle.textContent = copy.dropTitle;
    el.dropHint.textContent = copy.dropHint;
    el.chooseBtn.textContent = copy.choose;
    el.fileInput.setAttribute('accept', copy.accept);
    el.fileInput.value = '';
    el.createBtn.textContent = copy.create;
    hideAlert();
    hideResult();
    hideProgress();
    renderList();
  }

  function renderList() {
    var items = currentList();
    el.list.innerHTML = '';
    el.list.hidden = items.length === 0;
    el.listFoot.hidden = items.length === 0;
    var compact = items.length > 0;
    el.drop.classList.toggle('is-compact', compact);
    el.dropTitle.textContent = compact
      ? (state.mode === 'images' ? 'Add more photos' : 'Add more PDFs')
      : COPY[state.mode].dropTitle;
    el.createBtn.disabled = state.busy || items.length === 0;

    if (!items.length) return;

    items.forEach(function (item, index) {
      var li = document.createElement('li');
      li.className = 'item';

      if (item.kind === 'image') {
        var img = document.createElement('img');
        img.className = 'thumb';
        img.alt = '';
        img.src = item.previewUrl;
        li.appendChild(img);
      } else {
        var doc = document.createElement('span');
        doc.className = 'thumb-doc';
        doc.innerHTML = ICON.doc;
        li.appendChild(doc);
      }

      var body = document.createElement('div');
      body.className = 'item-body';
      var name = document.createElement('p');
      name.className = 'item-name';
      name.textContent = item.name;
      name.title = item.name;
      var meta = document.createElement('p');
      meta.className = 'item-meta';
      var bits = [fmtSize(item.size)];
      if (item.kind === 'pdf' && item.pages) bits.push(item.pages + (item.pages === 1 ? ' page' : ' pages'));
      meta.textContent = bits.join(' · ');
      body.appendChild(name);
      body.appendChild(meta);
      li.appendChild(body);

      var tools = document.createElement('div');
      tools.className = 'item-tools';
      tools.appendChild(iconBtn(ICON.up, 'Move up', index === 0, function () { moveItem(item.id, -1); }));
      tools.appendChild(iconBtn(ICON.down, 'Move down', index === items.length - 1, function () { moveItem(item.id, 1); }));
      tools.appendChild(iconBtn(ICON.remove, 'Remove', false, function () { removeItem(item.id); }));
      li.appendChild(tools);

      el.list.appendChild(li);
    });

    var pages = items.reduce(function (sum, item) { return sum + (item.pages || 1); }, 0);
    var unit = COPY[state.mode].unit;
    el.listMeta.textContent = items.length + ' ' + unit + (items.length === 1 ? '' : 's') +
      (pages > items.length ? ' · ' + pages + ' pages' : '');
  }

  function iconBtn(svg, label, disabled, onClick) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'icon-btn';
    btn.innerHTML = svg;
    btn.setAttribute('aria-label', label);
    btn.disabled = disabled;
    btn.addEventListener('click', onClick);
    return btn;
  }

  function moveItem(id, delta) {
    var items = currentList();
    var from = items.findIndex(function (i) { return i.id === id; });
    var to = from + delta;
    if (from < 0 || to < 0 || to >= items.length) return;
    var moved = items.splice(from, 1)[0];
    items.splice(to, 0, moved);
    renderList();
  }

  function removeItem(id) {
    var items = currentList();
    var index = items.findIndex(function (i) { return i.id === id; });
    if (index < 0) return;
    var item = items.splice(index, 1)[0];
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    renderList();
  }

  function clearAll() {
    currentList().forEach(function (item) {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
    state.lists[state.mode] = [];
    el.fileInput.value = '';
    hideAlert();
    hideResult();
    hideProgress();
    renderList();
  }

  /* ---------- adding files ---------- */

  function addFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;
    hideAlert();
    hideResult();

    var images = state.mode === 'images';
    var skipped = [];
    var accepted = files.filter(function (file) {
      var ok = images ? /^image\//i.test(file.type) || /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name)
        : /pdf$/i.test(file.type) || /\.pdf$/i.test(file.name);
      if (!ok) skipped.push(file.name);
      return ok;
    });

    if (!accepted.length) {
      showAlert(images
        ? 'Those files are not photos. Add JPG, PNG or another image.'
        : 'Those files are not PDFs. Add PDF files.');
      return;
    }

    if (images) {
      addImages(accepted);
    } else {
      addPdfs(accepted);
    }

    if (skipped.length) {
      showAlert('Skipped ' + skipped.length + ' file' + (skipped.length === 1 ? '' : 's') +
        ' that ' + (skipped.length === 1 ? 'is' : 'are') + ' not ' + (images ? 'an image' : 'a PDF') + '.');
    }
  }

  function addImages(files) {
    files.forEach(function (file) {
      var item = {
        id: 'f' + (++seq),
        kind: 'image',
        file: file,
        name: file.name || 'photo',
        size: file.size,
        pages: 1,
        previewUrl: URL.createObjectURL(file)
      };
      state.lists.images.push(item);
      // Reject photos the browser cannot decode now, not after the user taps Create.
      decodeImage(file).then(function (bitmap) {
        if (bitmap && bitmap.close) bitmap.close();
      }).catch(function () {
        var index = state.lists.images.indexOf(item);
        if (index >= 0) state.lists.images.splice(index, 1);
        URL.revokeObjectURL(item.previewUrl);
        renderList();
        showAlert('"' + item.name + '" could not be opened. This browser cannot read that photo format — try a JPG or PNG copy.');
      });
    });
    renderList();
  }

  function addPdfs(files) {
    files.forEach(function (file) {
      var item = {
        id: 'f' + (++seq),
        kind: 'pdf',
        file: file,
        name: file.name || 'document.pdf',
        size: file.size,
        pages: 0
      };
      state.lists.pdfs.push(item);
      file.arrayBuffer().then(function (buf) {
        item.bytes = buf;
        return PDFDocument.load(buf, { ignoreEncryption: true });
      }).then(function (doc) {
        item.pages = doc.getPageCount();
        renderList();
      }).catch(function () {
        var index = state.lists.pdfs.indexOf(item);
        if (index >= 0) state.lists.pdfs.splice(index, 1);
        renderList();
        showAlert('"' + item.name + '" could not be read. It may be password-protected or damaged.');
      });
    });
    renderList();
  }

  /* ---------- image decoding ---------- */

  // Decode through an <img> element: browsers apply the photo's EXIF orientation there,
  // so a picture taken sideways on a phone still lands upright in the PDF.
  function decodeImage(file) {
    return loadViaElement(file);
  }

  function loadViaElement(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('decode failed'));
      };
      img.src = url;
    });
  }

  function toCanvas(bitmap) {
    var width = bitmap.naturalWidth || bitmap.width;
    var height = bitmap.naturalHeight || bitmap.height;
    var max = CFG.imageMaxSide;
    var scale = Math.min(1, max / Math.max(width, height));
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function canvasToJpeg(canvas) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error('encode failed'));
      }, 'image/jpeg', CFG.imageQuality);
    });
  }

  async function embedPhoto(pdf, file) {
    var bitmap = await decodeImage(file);
    try {
      var canvas = toCanvas(bitmap);
      var blob = await canvasToJpeg(canvas);
      var bytes = new Uint8Array(await blob.arrayBuffer());
      return await pdf.embedJpg(bytes);
    } finally {
      if (bitmap && bitmap.close) bitmap.close();
    }
  }

  /* ---------- watermark ---------- */

  function watermarkText(font) {
    var raw = (el.wmText.value || '').trim() || CFG.watermark.text;
    var safe = '';
    for (var i = 0; i < raw.length; i++) {
      var ch = raw[i];
      var code = ch.codePointAt(0);
      if (code <= 255 && code !== 10 && code !== 13) safe += ch;
    }
    safe = safe.trim();
    if (!safe) safe = CFG.watermark.text;
    try {
      font.encodeText(safe);
      return safe;
    } catch (e) {
      return CFG.watermark.text;
    }
  }

  function stamp(page, font, text) {
    var size = page.getSize();
    var width = size.width;
    var height = size.height;
    var rotation = page.getRotation().angle % 360;
    var angle = CFG.watermark.angle - rotation; // the angle the mark appears at once the page is shown
    var theta = (angle * Math.PI) / 180;
    var fontSize = Math.max(CFG.watermark.minSize, Math.min(width, height) * CFG.watermark.sizeRatio);
    var textWidth = font.widthOfTextAtSize(text, fontSize);
    var stepU = textWidth + fontSize * 1.7;   // gap between marks along their own baseline
    var stepV = fontSize * 2.9;               // gap between rows, measured across the baseline
    var cos = Math.cos(theta);
    var sin = Math.sin(theta);
    var cx = width / 2;
    var cy = height / 2;
    var reach = Math.hypot(width, height) * 0.72;
    var nU = Math.ceil(reach / stepU) + 1;
    var nV = Math.ceil(reach / stepV) + 1;
    var margin = fontSize * 3;
    var spots = [];

    for (var j = -nV; j <= nV; j++) {
      for (var i = -nU; i <= nU; i++) {
        var x = cx + i * stepU * cos - j * stepV * sin;
        var y = cy + i * stepU * sin + j * stepV * cos;
        if (x < -margin || x > width + margin || y < -margin || y > height + margin) continue;
        spots.push([x, y]);
      }
    }

    // Two passes so the mark stays visible on white pages and on dark photos:
    // a pale pass that shows on dark areas, then the grey pass that shows on light ones.
    var passes = [CFG.watermark.light, CFG.watermark.dark];
    passes.forEach(function (pass) {
      var color = rgb(pass.color[0], pass.color[1], pass.color[2]);
      spots.forEach(function (spot) {
        page.drawText(text, {
          x: spot[0],
          y: spot[1],
          size: fontSize,
          font: font,
          color: color,
          opacity: pass.opacity,
          rotate: degrees(angle)
        });
      });
    });
  }

  /* ---------- building the PDF ---------- */

  function fileStamp() {
    var d = new Date();
    function pad(n) { return String(n).padStart(2, '0'); }
    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes());
  }

  async function createPdf() {
    if (state.busy) return;
    var items = currentList();
    if (!items.length) {
      showAlert(COPY[state.mode].empty);
      return;
    }

    setBusy(true);
    hideAlert();
    hideResult();
    setProgress(0.02, 'Starting…');

    try {
      await ensurePdfLib();
      var out = await PDFDocument.create();

      if (state.mode === 'images') {
        await addImagePages(out, items);
      } else {
        await addPdfPages(out, items);
      }

      if (out.getPageCount() === 0) {
        throw new Error('No pages were produced. Try a different file.');
      }

      setProgress(0.88, 'Stamping the watermark…');
      await nextFrame();
      var font = await out.embedFont(StandardFonts.HelveticaBold);
      var text = watermarkText(font);
      out.getPages().forEach(function (page) { stamp(page, font, text); });

      setProgress(0.94, 'Saving…');
      await nextFrame();
      out.setTitle(text + ' — ' + new Date().toLocaleDateString());
      out.setCreator('KREATION PDF Studio');
      out.setProducer('KREATION');
      var bytes = await out.save();

      var blob = new Blob([bytes], { type: 'application/pdf' });
      setProgress(1, 'Done.');
      hideProgress();
      showResult(blob, out.getPageCount(), text);
    } catch (err) {
      hideProgress();
      showAlert(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function addImagePages(out, items) {
    var total = items.length;
    for (var i = 0; i < total; i++) {
      setProgress((i / total) * 0.84, 'Adding photo ' + (i + 1) + ' of ' + total + '…');
      await nextFrame();
      var image = await embedPhoto(out, items[i].file);
      var landscape = image.width > image.height;
      var a4 = CFG.pageSize;
      var pageW = landscape ? a4.a4Height : a4.a4Width;
      var pageH = landscape ? a4.a4Width : a4.a4Height;
      var page = out.addPage([pageW, pageH]);
      var margin = CFG.margin;
      var scale = Math.min((pageW - margin * 2) / image.width, (pageH - margin * 2) / image.height);
      var drawW = image.width * scale;
      var drawH = image.height * scale;
      page.drawImage(image, {
        x: (pageW - drawW) / 2,
        y: (pageH - drawH) / 2,
        width: drawW,
        height: drawH
      });
    }
  }

  async function addPdfPages(out, items) {
    var total = items.length;
    for (var i = 0; i < total; i++) {
      setProgress((i / total) * 0.84, 'Merging PDF ' + (i + 1) + ' of ' + total + '…');
      await nextFrame();
      var item = items[i];
      var bytes = item.bytes || await item.file.arrayBuffer();
      var source;
      try {
        source = await PDFDocument.load(bytes, { ignoreEncryption: true });
      } catch (e) {
        throw new Error('"' + item.name + '" could not be opened. It may be password-protected or damaged.');
      }
      var pages = await out.copyPages(source, source.getPageIndices());
      pages.forEach(function (page) { out.addPage(page); });
    }
  }

  function errorMessage(err) {
    var msg = (err && err.message) ? err.message : 'Something went wrong.';
    if (/password|encrypt/i.test(msg)) return 'That PDF is password-protected. Remove the password and try again.';
    if (/memory|allocation/i.test(msg)) return 'That file is too large for this device to handle. Try fewer photos at a time.';
    return msg;
  }

  /* ---------- result ---------- */

  function showResult(blob, pages, text) {
    if (state.result && state.result.url) URL.revokeObjectURL(state.result.url);
    var url = URL.createObjectURL(blob);
    state.result = { url: url, blob: blob };
    var name = CFG.filenamePrefix + '-' + fileStamp() + '.pdf';

    el.downloadBtn.href = url;
    el.downloadBtn.download = name;
    el.openBtn.href = url;
    el.resultMeta.textContent = pages + (pages === 1 ? ' page' : ' pages') + ' · ' + fmtSize(blob.size) + ' · ' + text + ' watermark';
    el.result.hidden = false;
    el.result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function hideResult() {
    el.result.hidden = true;
  }

  /* ---------- wiring ---------- */

  el.tabs.forEach(function (btn) {
    btn.addEventListener('click', function () { setMode(btn.dataset.mode); });
  });

  el.chooseBtn.addEventListener('click', function () { el.fileInput.click(); });
  el.drop.addEventListener('click', function (event) {
    if (event.target === el.drop || event.target.classList.contains('drop-icon') ||
        event.target.classList.contains('drop-title') || event.target.classList.contains('drop-hint')) {
      el.fileInput.click();
    }
  });
  el.fileInput.addEventListener('change', function () {
    addFiles(el.fileInput.files);
    el.fileInput.value = '';
  });

  ['dragenter', 'dragover'].forEach(function (type) {
    el.drop.addEventListener(type, function (event) {
      event.preventDefault();
      el.drop.classList.add('is-over');
    });
  });
  ['dragleave', 'dragend'].forEach(function (type) {
    el.drop.addEventListener(type, function () { el.drop.classList.remove('is-over'); });
  });
  el.drop.addEventListener('drop', function (event) {
    event.preventDefault();
    el.drop.classList.remove('is-over');
    if (event.dataTransfer && event.dataTransfer.files) addFiles(event.dataTransfer.files);
  });

  el.clearBtn.addEventListener('click', clearAll);
  el.createBtn.addEventListener('click', createPdf);

  setMode('images');
  renderList();
})();
