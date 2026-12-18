"use strict";

/* =====================================================================
   report.js - "Download PDF Report" (per algorithm) and
   "Download Comparison Report"

   Uses jsPDF + jsPDF-AutoTable (loaded from a CDN in index.html).
   All numbers come from window.CPUReportData, which re-runs the real
   scheduling engine in script.js. Nothing is hardcoded here.

   Buttons are found by data attributes in index.html:
     data-pdf-algo="fcfs|sjf|srtf|priority|rr"   -> one algorithm report
     data-pdf-compare                            -> comparison report
   ===================================================================== */
(function () {
  if (typeof document === "undefined") return;

  const LEFT = 15, WIDTH = 180, TOP = 20, BOTTOM_MARGIN = 20;
  const COLOR = {
    dark: [17, 24, 39], text: [30, 41, 59], muted: [100, 116, 139], line: [203, 213, 225],
    soft: [241, 245, 249], purple: [139, 92, 246], cyan: [6, 182, 212], idle: [148, 163, 184],
    bestFill: [209, 250, 229], bestText: [21, 128, 61]
  };
  const FILE_NAME = { fcfs: "FCFS", sjf: "SJF", srtf: "SRTF", priority: "Priority", rr: "RoundRobin" };
  const METRICS = [["wt", "Average Waiting Time"], ["tat", "Average Turnaround Time"], ["rt", "Average Response Time"]];

  /* ---------- small helpers ---------- */
  const hexToRgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const clean = s => String(s).replace(/[\u2013\u2014]/g, "-");
  const two = v => Number(v).toFixed(2);
  const pageSize = doc => ({ w: doc.internal.pageSize.getWidth(), h: doc.internal.pageSize.getHeight() });

  function newDoc() {
    if (!window.jspdf || !window.jspdf.jsPDF) throw new Error("The PDF library (jsPDF) did not load. Check your internet connection and refresh the page.");
    const doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" });
    if (typeof doc.autoTable !== "function") throw new Error("The PDF table plugin (jsPDF-AutoTable) did not load. Check your internet connection and refresh the page.");
    return doc;
  }

  /* start a new page when fewer than h millimetres are left */
  function ensure(doc, y, h) {
    if (y + h > pageSize(doc).h - BOTTOM_MARGIN) { doc.addPage(); return TOP; }
    return y;
  }

  /* ---------- building blocks ---------- */
  function drawHeader(doc, subtitle, accent) {
    const { w } = pageSize(doc);
    doc.setFillColor(...COLOR.dark); doc.rect(0, 0, w, 30, "F");
    doc.setFillColor(...accent); doc.rect(0, 30, w, 1.6, "F");
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(19);
    doc.text("CPU Scheduling Simulator", LEFT, 14);
    doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(...COLOR.cyan);
    doc.text(clean(subtitle), LEFT, 22);
    doc.setTextColor(203, 213, 225); doc.setFontSize(8);
    doc.text("Generated " + new Date().toLocaleString(), w - LEFT, 22, { align: "right" });
    return 40;
  }

  function sectionTitle(doc, y, text, accent) {
    y = ensure(doc, y, 14);
    doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(...COLOR.text);
    doc.text(clean(text), LEFT, y);
    doc.setDrawColor(...accent); doc.setLineWidth(0.7); doc.line(LEFT, y + 2, LEFT + WIDTH, y + 2);
    return y + 9;
  }

  function paragraph(doc, y, text, size) {
    doc.setFont("helvetica", "normal"); doc.setFontSize(size || 10); doc.setTextColor(...COLOR.text);
    const lines = doc.splitTextToSize(clean(text), WIDTH);
    const lineH = (size || 10) * 0.5;
    for (const line of lines) { y = ensure(doc, y, lineH + 1); doc.text(line, LEFT, y); y += lineH; }
    return y + 3;
  }

  function table(doc, y, head, body, accent, extra) {
    doc.autoTable(Object.assign({
      startY: y, head: [head], body, theme: "grid",
      margin: { left: LEFT, right: LEFT, bottom: BOTTOM_MARGIN },
      headStyles: { fillColor: accent, textColor: [255, 255, 255], halign: "center", fontStyle: "bold" },
      styles: { fontSize: 9.5, cellPadding: 2.4, halign: "center", lineColor: COLOR.line, lineWidth: 0.2, textColor: COLOR.text },
      alternateRowStyles: { fillColor: [247, 249, 252] },
      columnStyles: { 0: { halign: "left", fontStyle: "bold" } }
    }, extra || {}));
    return doc.lastAutoTable.finalY + 7;
  }

  function inputTable(doc, y, procs, accent) {
    return table(doc, y, ["PID", "Arrival Time (AT)", "Burst Time (BT)", "Priority"],
      procs.map(p => [p.pid, p.at, p.bt, p.pr]), accent);
  }

  function resultTable(doc, y, rows, accent) {
    return table(doc, y, ["PID", "AT", "BT", "CT", "TAT", "WT", "RT"],
      rows.map(r => [r.pid, r.at, r.bt, r.ct, r.tat, r.wt, r.rt]), accent);
  }

  /* Gantt chart drawn from the real execution segments. Long timelines wrap onto several rows. */
  function drawGantt(doc, y, segs, colors) {
    const total = segs.length ? segs[segs.length - 1].end : 0;
    if (!total) return paragraph(doc, y, "No execution recorded.");
    const perRow = Math.min(30, total), unit = WIDTH / perRow, rowH = 12;
    doc.setFont("helvetica", "bold");
    for (let start = 0; start < total; start += perRow) {
      y = ensure(doc, y, rowH + 12);
      const end = Math.min(start + perRow, total);
      for (const s of segs) {
        if (s.end <= start || s.start >= end) continue;
        const a = Math.max(s.start, start), b = Math.min(s.end, end);
        const x = LEFT + (a - start) * unit, w = (b - a) * unit, idle = s.pid === "IDLE";
        doc.setFillColor(...(idle ? COLOR.idle : hexToRgb(colors[s.pid] || "#8B5CF6")));
        doc.rect(x, y, w, rowH, "F");
        doc.setDrawColor(255, 255, 255); doc.setLineWidth(0.4); doc.rect(x, y, w, rowH, "S");
        const label = idle ? "Idle" : s.pid;
        if (w >= (idle ? 9 : 5)) {
          doc.setTextColor(255, 255, 255); doc.setFontSize(w < 8 ? 6.5 : 9);
          doc.text(label, x + w / 2, y + rowH / 2 + 1.4, { align: "center" });
        }
        if (s.start >= start) {
          doc.setTextColor(...COLOR.muted); doc.setFontSize(7.5); doc.setFont("helvetica", "normal");
          doc.text(String(a), x, y + rowH + 4.5, { align: "center" });
          doc.setFont("helvetica", "bold");
        }
      }
      doc.setTextColor(...COLOR.muted); doc.setFontSize(7.5); doc.setFont("helvetica", "normal");
      doc.text(String(end), LEFT + (end - start) * unit, y + rowH + 4.5, { align: "center" });
      doc.setFont("helvetica", "bold");
      y += rowH + 11;
    }
    return y;
  }

  function averageBoxes(doc, y, avg, quantum, accent) {
    const items = [["Average Waiting Time", two(avg.wt)], ["Average Turnaround Time", two(avg.tat)], ["Average Response Time", two(avg.rt)]];
    if (quantum !== null && quantum !== undefined) items.push(["Time Quantum", String(quantum)]);
    const gap = 4, bw = (WIDTH - gap * (items.length - 1)) / items.length, bh = 22;
    y = ensure(doc, y, bh + 4);
    items.forEach((it, i) => {
      const x = LEFT + i * (bw + gap);
      doc.setFillColor(...COLOR.soft); doc.setDrawColor(...COLOR.line); doc.setLineWidth(0.3);
      doc.roundedRect(x, y, bw, bh, 2, 2, "FD");
      doc.setFillColor(...accent); doc.rect(x, y + 2, 1.2, bh - 4, "F");
      doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...COLOR.muted);
      doc.text(it[0], x + bw / 2, y + 7, { align: "center" });
      doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.setTextColor(...COLOR.text);
      doc.text(it[1], x + bw / 2, y + 16.5, { align: "center" });
    });
    return y + bh + 7;
  }

  /* Gantt + results + averages for one algorithm (used by both reports) */
  function algorithmBody(doc, y, d, accent) {
    y = sectionTitle(doc, y, "Gantt Chart", accent);
    y = drawGantt(doc, y, d.segs, d.colors);
    y = sectionTitle(doc, y + 2, "Final Calculation Table", accent);
    y = resultTable(doc, y, d.rows, accent);
    y = sectionTitle(doc, y, "Averages", accent);
    y = averageBoxes(doc, y, d.avg, d.key === "rr" ? d.quantum : null, accent);
    y = ensure(doc, y, 12);
    doc.setFont("helvetica", "italic"); doc.setFontSize(8.5); doc.setTextColor(...COLOR.muted);
    doc.text("CT = Completion Time, TAT = CT - AT, WT = TAT - BT, RT = First CPU Start Time - AT", LEFT, y);
    return y + 6;
  }

  /* footer with page numbers on every page */
  function addFooters(doc, label) {
    const { w, h } = pageSize(doc), n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i);
      doc.setDrawColor(...COLOR.line); doc.setLineWidth(0.3); doc.line(LEFT, h - 13, w - LEFT, h - 13);
      doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...COLOR.muted);
      doc.text("CPU Scheduling Simulator - " + clean(label), LEFT, h - 8);
      doc.text("Page " + i + " of " + n, w - LEFT, h - 8, { align: "right" });
    }
  }

  /* ---------- report 1: ONE algorithm (chosen by the button that was clicked) ---------- */
  function buildAlgorithmReport(key) {
    if (!window.CPUReportData || !CPUReportData.hasProcs()) throw new Error("Add processes (or press Load Sample Data) first.");
    if (!FILE_NAME[key]) throw new Error("Unknown algorithm: " + key);
    const d = CPUReportData.forAlgorithm(key);
    const accent = hexToRgb(d.algo.color);
    const doc = newDoc();
    let y = drawHeader(doc, "Simulation Report - " + d.algo.label, accent);

    y = sectionTitle(doc, y, "Algorithm", accent);
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...accent);
    doc.text(clean(d.algo.label), LEFT, y); y += 5.5;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...COLOR.muted);
    doc.text(clean(d.algo.name + " | " + d.algo.type + " scheduling"), LEFT, y); y += 5;
    y = paragraph(doc, y, d.algo.desc, 9.5);
    if (d.key === "rr") {
      doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...COLOR.text);
      doc.text("Time Quantum: " + d.quantum, LEFT, y); y += 8;
    }
    y = sectionTitle(doc, y, "Input Processes", accent);
    y = inputTable(doc, y, d.procs, accent);
    y = algorithmBody(doc, y, d, accent);

    addFooters(doc, d.algo.short + " Report");
    const fileName = FILE_NAME[d.key] + "_Report.pdf";
    doc.save(fileName);
    return fileName;
  }

  /* ---------- report 2: all five algorithms ---------- */
  function winnersOf(all, metric) {
    const min = Math.min.apply(null, all.map(d => d.avg[metric]));
    return all.filter(d => Math.abs(d.avg[metric] - min) < 1e-9).map(d => d.key);
  }

  function drawBars(doc, y, title, all, metric) {
    const max = Math.max.apply(null, all.map(d => d.avg[metric])), best = winnersOf(all, metric);
    y = ensure(doc, y, 10 + all.length * 8);
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...COLOR.text);
    doc.text(title, LEFT, y); y += 5;
    for (const d of all) {
      const len = max > 0 ? (d.avg[metric] / max) * 100 : 0;
      doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...COLOR.text);
      doc.text(clean(d.algo.short), LEFT, y + 4.2);
      doc.setFillColor(...hexToRgb(d.algo.color)); doc.rect(LEFT + 32, y, Math.max(len, 0.5), 5.5, "F");
      doc.setFont("helvetica", best.includes(d.key) ? "bold" : "normal");
      doc.text(two(d.avg[metric]) + (best.includes(d.key) ? "  (best)" : ""), LEFT + 36 + len, y + 4.2);
      y += 8;
    }
    return y + 3;
  }

  function buildComparisonReport() {
    if (!window.CPUReportData || !CPUReportData.hasProcs()) throw new Error("Add processes (or press Load Sample Data) first.");
    const all = CPUReportData.all();
    const doc = newDoc();
    let y = drawHeader(doc, "Algorithm Comparison Report", COLOR.purple);

    y = sectionTitle(doc, y, "Input Dataset (same for all five algorithms)", COLOR.purple);
    y = inputTable(doc, y, all[0].procs, COLOR.purple);
    y = paragraph(doc, y - 2, "Round Robin time quantum: " + all[0].quantum, 10);

    y = sectionTitle(doc, y, "Comparison Table", COLOR.purple);
    const wins = {};
    METRICS.forEach(([m]) => { wins[m] = winnersOf(all, m); });
    const body = all.map(d => [d.algo.label, d.algo.type, two(d.avg.wt), two(d.avg.tat), two(d.avg.rt)]);
    const bestRow = ["Best", ""].concat(METRICS.map(([m]) =>
      wins[m].length === all.length ? "Tie: all " + all.length
        : wins[m].length > 1 ? "Tie: " + wins[m].map(k => all.find(d => d.key === k).algo.short).join(", ")
        : all.find(d => d.key === wins[m][0]).algo.short));
    body.push(bestRow);
    y = table(doc, y, ["Algorithm", "Scheduling Type", "Average WT", "Average TAT", "Average RT"], body, COLOR.purple, {
      columnStyles: { 0: { halign: "left", fontStyle: "bold", cellWidth: 62 } },
      didParseCell: data => {
        if (data.section !== "body") return;
        const isBestRow = data.row.index === all.length;
        if (isBestRow) { data.cell.styles.fontStyle = "bold"; data.cell.styles.textColor = COLOR.bestText; data.cell.styles.fillColor = COLOR.soft; return; }
        const metric = ["wt", "tat", "rt"][data.column.index - 2];
        if (metric && wins[metric].includes(all[data.row.index].key)) {
          data.cell.styles.fillColor = COLOR.bestFill; data.cell.styles.textColor = COLOR.bestText; data.cell.styles.fontStyle = "bold";
        }
      }
    });

    y = sectionTitle(doc, y, "Comparison Graphs", COLOR.purple);
    METRICS.forEach(([m, title]) => { y = drawBars(doc, y, title, all, m); });

    y = sectionTitle(doc, y, "Conclusion", COLOR.purple);
    CPUReportData.conclusionText().split(/\n\s*\n/).forEach(p => { if (p.trim()) y = paragraph(doc, y, p.trim(), 9.5); });

    all.forEach(d => {
      const accent = hexToRgb(d.algo.color);
      doc.addPage();
      let py = TOP;
      doc.setFillColor(...accent); doc.roundedRect(LEFT, py - 6, WIDTH, 12, 2, 2, "F");
      doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(255, 255, 255);
      doc.text(clean(d.algo.label), LEFT + 4, py + 2);
      py += 14;
      if (d.key === "rr") { doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...COLOR.text); doc.text("Time Quantum: " + d.quantum, LEFT, py); py += 7; }
      algorithmBody(doc, py, d, accent);
    });

    addFooters(doc, "Comparison Report");
    doc.save("CPU_Scheduling_Comparison.pdf");
    return "CPU_Scheduling_Comparison.pdf";
  }

  /* ---------- button wiring (event delegation) ----------
     One click listener on the whole page. It catches every button that has
     data-pdf-algo or data-pdf-compare, even buttons inside sections that
     start hidden or are re-rendered later. */
  function showMessage(btn, text, kind) {
    /* use the message span next to the button; fall back to #reportMsg */
    const bar = btn.closest(".report-bar");
    const msg = (bar && bar.querySelector(".msg")) || document.getElementById("reportMsg");
    if (msg) { msg.textContent = text; msg.className = "msg " + kind; }
  }

  document.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-pdf-algo], [data-pdf-compare]");
    if (!btn) return;
    try {
      const name = btn.hasAttribute("data-pdf-compare")
        ? buildComparisonReport()
        : buildAlgorithmReport(btn.getAttribute("data-pdf-algo"));
      showMessage(btn, "Downloaded " + name + ".", "ok");
    } catch (err) {
      showMessage(btn, "Could not create the PDF: " + err.message, "error");
      if (window.console) console.error(err);
    }
  });
})();