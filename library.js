"use strict";

/* =====================================================================
   library.js - Study Material Library
   - PDFs are stored in this browser's IndexedDB (see storage.js).
   - PDF.js (loaded from a CDN in index.html) renders previews and
     extracts selectable text. Scanned PDFs have no selectable text, so
     they would need OCR; this app does not run OCR.
   - Nothing is uploaded to a server. Files stay on this device/browser.
   ===================================================================== */
(function () {
  if (typeof document === "undefined" || !document.getElementById("libDrop")) return;

  const $ = id => document.getElementById(id);
  const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MAX_BYTES = 25 * 1024 * 1024;          /* 25 MB per PDF */
  const MAX_TEXT_CHARS = 500000;               /* extracted text kept per document */
  const MAX_PAGES_TO_READ = 300;               /* text extraction page limit */
  const CATEGORIES = ["CPU Scheduling", "Operating Systems Notes", "Solved Examples", "Previous Year Questions", "Other"];
  const hasPdfJs = () => typeof pdfjsLib !== "undefined";
  if (hasPdfJs()) pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

  const lib = { docs: [], search: "", category: "All", openId: null, pending: null, pendingViewer: null, openViewer: null };

  /* ---------- small helpers ---------- */
  const fmtSize = b => (b < 1024 * 1024 ? (b / 1024).toFixed(1) + " KB" : (b / 1024 / 1024).toFixed(2) + " MB");
  const fmtDate = t => new Date(t).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  const newId = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : "doc-" + Date.now() + "-" + Math.random().toString(16).slice(2));
  function showError(msg) { const e = $("libError"); e.textContent = msg || ""; e.hidden = !msg; }
  function showInfo(msg) { const e = $("libInfo"); e.textContent = msg || ""; e.hidden = !msg; }

  async function isPdfFile(file) {
    const nameOk = /\.pdf$/i.test(file.name);
    const typeOk = file.type === "application/pdf" || file.type === "";
    if (!nameOk || !typeOk) return false;
    const head = new TextDecoder().decode(await file.slice(0, 5).arrayBuffer());
    return head.startsWith("%PDF");   /* a real PDF always starts with %PDF */
  }

  /* ---------- PDF viewer (one page at a time, drawn with PDF.js) ---------- */
  function createViewer(container) {
    container.innerHTML =
      '<div class="pdf-bar"><button class="btn" data-a="prev">Previous</button><span class="pdf-page">-</span><button class="btn" data-a="next">Next</button></div>' +
      '<div class="pdf-canvas-wrap"><canvas></canvas><p class="empty pdf-msg"></p></div>';
    const canvas = container.querySelector("canvas");
    const label = container.querySelector(".pdf-page");
    const msg = container.querySelector(".pdf-msg");
    const prev = container.querySelector('[data-a="prev"]'), next = container.querySelector('[data-a="next"]');
    let pdf = null, loadingTask = null, page = 1, task = null, token = 0;

    async function draw() {
      if (!pdf) return;
      const my = ++token;
      if (task) { try { task.cancel(); } catch (e) { /* ignore */ } }
      const p = await pdf.getPage(page);
      if (my !== token) return;
      const base = p.getViewport({ scale: 1 });
      const width = Math.max(280, container.clientWidth - 8);
      const scale = Math.min(2.2, width / base.width);
      const vp = p.getViewport({ scale });
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.floor(vp.width * ratio); canvas.height = Math.floor(vp.height * ratio);
      canvas.style.width = Math.floor(vp.width) + "px"; canvas.style.height = Math.floor(vp.height) + "px";
      task = p.render({ canvasContext: canvas.getContext("2d"), viewport: vp, transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : null });
      try { await task.promise; } catch (e) { /* cancelled by a newer draw */ }
      label.textContent = "Page " + page + " of " + pdf.numPages;
      prev.disabled = page <= 1; next.disabled = page >= pdf.numPages;
    }

    prev.onclick = () => { if (page > 1) { page--; draw(); } };
    next.onclick = () => { if (pdf && page < pdf.numPages) { page++; draw(); } };

    return {
      async load(blob) {
        canvas.style.display = "none"; msg.textContent = "";
        if (!hasPdfJs()) { msg.textContent = "The PDF preview needs PDF.js, which could not load. Check your internet connection and refresh. You can still open or download the file."; return null; }
        try {
          loadingTask = pdfjsLib.getDocument({ data: await blob.arrayBuffer() });
          pdf = await loadingTask.promise;
          page = 1; canvas.style.display = ""; await draw();
          return pdf;
        } catch (e) {
          msg.textContent = "This PDF could not be previewed (it may be damaged or password-protected).";
          return null;
        }
      },
      destroy() {
        token++; pdf = null;
        /* the loading task owns the document in every PDF.js version */
        if (loadingTask) { try { loadingTask.destroy(); } catch (e) { /* ignore */ } loadingTask = null; }
      }
    };
  }

  /* ---------- text extraction (selectable text only, no OCR) ---------- */
  async function extractText(pdf) {
    const pages = pdf.numPages, limit = Math.min(pages, MAX_PAGES_TO_READ);
    let text = "";
    for (let i = 1; i <= limit && text.length < MAX_TEXT_CHARS; i++) {
      const content = await (await pdf.getPage(i)).getTextContent();
      text += content.items.map(it => it.str).join(" ") + "\n\n";
    }
    text = text.replace(/[ \t]+/g, " ").trim().slice(0, MAX_TEXT_CHARS);
    const letters = (text.match(/[A-Za-z0-9]/g) || []).length;
    const status = letters < 40 || letters / limit < 15 ? "none" : "ok";
    return { text: status === "ok" ? text : "", status, pages, truncated: pages > limit };
  }

  const STATUS_TEXT = {
    ok: "Text extracted",
    none: "No selectable text found. This looks like a scanned PDF, so reading its text would need OCR, which this app does not do. Preview, open and download still work.",
    unavailable: "Text extraction is unavailable because PDF.js did not load.",
    failed: "Text could not be extracted from this PDF."
  };

  /* ---------- upload flow ---------- */
  async function chooseFile(file) {
    showError(""); showInfo("");
    if (!file) return;
    if (!(await isPdfFile(file))) return showError("Only PDF files are accepted. \"" + file.name + "\" is not a valid PDF.");
    if (file.size === 0) return showError("This file is empty.");
    if (file.size > MAX_BYTES) return showError("This PDF is " + fmtSize(file.size) + ". The limit is " + fmtSize(MAX_BYTES) + " per file.");

    clearPending();
    lib.pending = { file, extract: null, result: null };
    $("libForm").hidden = false;
    $("libFileInfo").innerHTML = "<strong>" + escHtml(file.name) + "</strong> &middot; " + fmtSize(file.size) + " &middot; selected " + fmtDate(Date.now());
    $("libTitle").value = file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ");
    $("libDesc").value = "";
    $("libSave").disabled = false;
    $("libStatus").textContent = "Reading the PDF...";

    lib.pendingViewer = createViewer($("libPendingView"));
    const pdf = await lib.pendingViewer.load(file);
    lib.pending.extract = (async () => {
      if (!hasPdfJs()) return { text: "", status: "unavailable", pages: null };
      if (!pdf) return { text: "", status: "failed", pages: null };
      try { return await extractText(pdf); } catch (e) { return { text: "", status: "failed", pages: pdf.numPages }; }
    })();
    const res = await lib.pending.extract;
    if (!lib.pending || lib.pending.file !== file) return;
    lib.pending.result = res;
    $("libStatus").textContent = res.status === "ok"
      ? "Text extracted: " + res.text.length.toLocaleString() + " characters from " + res.pages + " page(s)" + (res.truncated ? " (first " + MAX_PAGES_TO_READ + " pages)" : "") + "."
      : STATUS_TEXT[res.status];
  }

  function clearPending() {
    if (lib.pendingViewer) lib.pendingViewer.destroy();
    lib.pendingViewer = null; lib.pending = null;
    $("libForm").hidden = true; $("libPendingView").innerHTML = ""; $("libFile").value = "";
  }

  async function saveDocument() {
    if (!lib.pending) return;
    const title = $("libTitle").value.trim();
    if (!title) return showError("Please enter a document title.");
    $("libSave").disabled = true;
    showError("");
    const res = lib.pending.result || await lib.pending.extract;
    const file = lib.pending.file;
    const record = {
      id: newId(), title, category: $("libCategory").value, description: $("libDesc").value.trim(), notes: "",
      filename: file.name, size: file.size, uploadedAt: Date.now(),
      pages: res.pages, text: res.text, textStatus: res.status
    };
    try {
      await AppDB.saveDocument(record, file);
    } catch (e) {
      $("libSave").disabled = false;
      return showError("Could not save the document. Your browser storage may be full or blocked (private mode?). " + (e && e.message ? e.message : ""));
    }
    clearPending();
    showInfo("Saved \"" + title + "\" in this browser.");
    await refresh();
    openDoc(record.id);
  }

  /* ---------- list, search, filters ---------- */
  async function refresh() {
    try { lib.docs = (await AppDB.getAll("documents")).sort((a, b) => b.uploadedAt - a.uploadedAt); }
    catch (e) { lib.docs = []; showError("Saved documents could not be loaded: " + e.message); }
    renderFilters(); renderList(); showUsage();
  }

  async function showUsage() {
    if (!(navigator.storage && navigator.storage.estimate)) return;
    try {
      const { usage, quota } = await navigator.storage.estimate();
      $("libUsage").textContent = "Browser storage used: " + fmtSize(usage) + " of about " + fmtSize(quota) + ".";
    } catch (e) { /* ignore */ }
  }

  function matches(d, words) {
    const hay = [d.title, d.category, d.description, d.notes, d.filename, d.text].join(" \n ").toLowerCase();
    return words.every(w => hay.includes(w));
  }

  function snippet(d, words) {
    const low = (d.text || "").toLowerCase(), i = low.indexOf(words[0]);
    if (i < 0) return "";
    const part = d.text.slice(Math.max(0, i - 60), i + 100);
    let html = escHtml(part);
    words.forEach(w => { html = html.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), m => "<mark>" + m + "</mark>"); });
    return "..." + html + "...";
  }

  function renderFilters() {
    const cats = ["All"].concat(CATEGORIES.filter(c => lib.docs.some(d => d.category === c)));
    if (!cats.includes(lib.category)) lib.category = "All";
    $("libFilters").innerHTML = cats.map(c => '<button class="chip-btn' + (c === lib.category ? " active" : "") + '" data-cat="' + escHtml(c) + '">' + escHtml(c) +
      " (" + (c === "All" ? lib.docs.length : lib.docs.filter(d => d.category === c).length) + ")</button>").join("");
  }

  function renderList() {
    const words = lib.search.toLowerCase().split(/\s+/).filter(Boolean);
    const shown = lib.docs.filter(d => (lib.category === "All" || d.category === lib.category) && matches(d, words));
    if (!lib.docs.length) { $("libList").innerHTML = '<p class="empty">No saved documents yet. Upload a PDF above to start your library.</p>'; return; }
    if (!shown.length) { $("libList").innerHTML = '<p class="empty">No documents match your search or filter.</p>'; return; }
    $("libList").innerHTML = shown.map(d => {
      const snip = words.length ? snippet(d, words) : "";
      return '<button class="doc-card' + (d.id === lib.openId ? " active" : "") + '" data-id="' + d.id + '"><span class="tag">' + escHtml(d.category) + "</span>" +
        "<h4>" + escHtml(d.title) + "</h4>" +
        '<p class="hint">' + escHtml(d.filename) + " &middot; " + fmtSize(d.size) + (d.pages ? " &middot; " + d.pages + " page(s)" : "") + "<br>Uploaded " + fmtDate(d.uploadedAt) + "</p>" +
        (d.description ? "<p>" + escHtml(d.description) + "</p>" : "") +
        (d.textStatus === "none" ? '<p class="warn">Scanned PDF: text not searchable</p>' : "") +
        (snip ? '<p class="snippet">' + snip + "</p>" : "") + "</button>";
    }).join("");
  }

  /* ---------- open a saved document ---------- */
  async function openDoc(id) {
    const d = lib.docs.find(x => x.id === id);
    if (!d) return;
    lib.openId = id; renderList();
    if (lib.openViewer) lib.openViewer.destroy();
    const box = $("libDetail");
    box.hidden = false;
    box.innerHTML =
      '<div class="detail-head"><h3>' + escHtml(d.title) + '</h3><div class="btn-row">' +
      '<button class="btn" id="dOpen">Open in new tab</button><button class="btn" id="dDownload">Download</button><button class="btn danger" id="dDelete">Delete</button></div></div>' +
      '<div class="detail-grid"><div><div id="dView" class="pdf-view"></div></div><div>' +
      "<h4>Document details</h4><dl class=\"meta\">" +
      "<dt>File name</dt><dd>" + escHtml(d.filename) + "</dd><dt>File size</dt><dd>" + fmtSize(d.size) + "</dd><dt>Uploaded</dt><dd>" + fmtDate(d.uploadedAt) + "</dd>" +
      "<dt>Category</dt><dd>" + escHtml(d.category) + "</dd><dt>Pages</dt><dd>" + (d.pages || "unknown") + "</dd>" +
      (d.description ? "<dt>Description</dt><dd>" + escHtml(d.description) + "</dd>" : "") + "</dl>" +
      '<h4>My notes</h4><textarea id="dNotes" rows="5" placeholder="Write your own notes about this document...">' + escHtml(d.notes || "") + '</textarea>' +
      '<div class="btn-row"><button class="btn primary" id="dSaveNotes">Save Notes</button><span class="msg" id="dNoteMsg"></span></div>' +
      '<h4>Extracted text preview</h4><div id="dText"></div></div></div>';
    $("dText").innerHTML = d.textStatus === "ok"
      ? '<pre class="text-preview">' + escHtml(d.text.slice(0, 1500)) + (d.text.length > 1500 ? "\n..." : "") + '</pre><p class="hint">' + d.text.length.toLocaleString() + " characters extracted. Search above looks through all of it.</p>"
      : '<p class="warn">' + escHtml(STATUS_TEXT[d.textStatus] || STATUS_TEXT.failed) + "</p>";

    $("dOpen").onclick = () => withBlob(d, url => window.open(url, "_blank"));
    $("dDownload").onclick = () => withBlob(d, url => { const a = document.createElement("a"); a.href = url; a.download = d.filename; document.body.appendChild(a); a.click(); a.remove(); });
    $("dDelete").onclick = () => deleteDoc(d);
    $("dSaveNotes").onclick = async () => {
      d.notes = $("dNotes").value;
      try { await AppDB.put("documents", d); $("dNoteMsg").textContent = "Notes saved."; $("dNoteMsg").className = "msg ok"; }
      catch (e) { $("dNoteMsg").textContent = "Could not save notes."; $("dNoteMsg").className = "msg error"; }
    };

    const blob = await AppDB.get("files", id);
    if (lib.openId !== id) return;
    if (!blob) { $("dView").innerHTML = '<p class="warn">The stored file could not be found.</p>'; return; }
    lib.openViewer = createViewer($("dView"));
    lib.openViewer.load(blob);
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function withBlob(d, use) {
    const blob = await AppDB.get("files", d.id);
    if (!blob) return showError("The stored file could not be found.");
    const url = URL.createObjectURL(blob);
    use(url);
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function deleteDoc(d) {
    if (!confirm("Delete \"" + d.title + "\" and its notes and extracted text from this browser? This cannot be undone.")) return;
    try { await AppDB.deleteDocument(d.id); } catch (e) { return showError("Could not delete the document: " + e.message); }
    if (lib.openViewer) lib.openViewer.destroy();
    lib.openViewer = null; lib.openId = null;
    $("libDetail").hidden = true; $("libDetail").innerHTML = "";
    showInfo("Deleted \"" + d.title + "\".");
    refresh();
  }

  /* ---------- wiring ---------- */
  $("libCategory").innerHTML = CATEGORIES.map(c => "<option>" + c + "</option>").join("");
  $("libPick").addEventListener("click", () => $("libFile").click());
  $("libFile").addEventListener("change", e => chooseFile(e.target.files[0]));
  const drop = $("libDrop");
  ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", e => {
    if (e.dataTransfer.files.length > 1) showInfo("Only one PDF can be added at a time. Using the first file.");
    chooseFile(e.dataTransfer.files[0]);
  });
  drop.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("libFile").click(); } });
  $("libSave").addEventListener("click", saveDocument);
  $("libCancel").addEventListener("click", () => { clearPending(); showError(""); });
  $("libSearch").addEventListener("input", e => { lib.search = e.target.value; renderList(); });
  $("libFilters").addEventListener("click", e => { const b = e.target.closest("[data-cat]"); if (!b) return; lib.category = b.dataset.cat; renderFilters(); renderList(); });
  $("libList").addEventListener("click", e => { const c = e.target.closest("[data-id]"); if (c) openDoc(c.dataset.id); });

  refresh();
})();
