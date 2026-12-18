"use strict";

/* =====================================================================
   PART 1 - SCHEDULING ENGINE (no DOM code here)
   simulate() runs one algorithm and returns a list of "steps".
   Every step is one meaningful event (arrival, selection, idle,
   quantum expiry, completion). The UI only draws these steps, so the
   Gantt chart, queue and tables always come from real algorithm logic.
   ===================================================================== */

const ALGOS = {
  fcfs: {
    key: "fcfs", short: "FCFS", name: "First Come First Served", label: "FCFS (Non-Preemptive)",
    type: "Non-Preemptive", color: "#3B82F6",
    desc: "The process that arrives first gets the CPU first. Once execution starts, it continues until completion."
  },
  sjf: {
    key: "sjf", short: "SJF", name: "Shortest Job First", label: "SJF (Non-Preemptive)",
    type: "Non-Preemptive", color: "#22C55E",
    desc: "The process with the shortest burst time among the arrived processes is selected. Once execution starts, it continues until completion. This is NOT SRTF."
  },
  srtf: {
    key: "srtf", short: "SRTF", name: "Shortest Remaining Time First", label: "SRTF (Preemptive \u2013 Shortest Remaining Time First)",
    type: "Preemptive", color: "#F97316",
    desc: "SRTF selects the process with the shortest remaining execution time. If a new process arrives with a shorter remaining time than the currently running process, the CPU switches to the new process."
  },
  priority: {
    key: "priority", short: "Priority", name: "Priority Scheduling", label: "Priority (Non-Preemptive Priority)",
    type: "Non-Preemptive", color: "#8B5CF6",
    desc: "The process with the highest priority among the arrived processes is selected. A smaller priority number means a higher priority (1 beats 2). Once execution starts, it continues until completion."
  },
  rr: {
    key: "rr", short: "Round Robin", name: "Round Robin", label: "Round Robin (Preemptive)",
    type: "Preemptive", color: "#06B6D4",
    desc: "Each process receives CPU time for a fixed time quantum. If it does not finish, it returns to the end of the ready queue."
  }
};
const ALGO_ORDER = ["fcfs", "sjf", "srtf", "priority", "rr"];

/* Tie-breaking: primary key, then earlier arrival, then input order */
const COMPARE = {
  fcfs: (a, b) => a.at - b.at || a.idx - b.idx,
  sjf: (a, b) => a.bt - b.bt || a.at - b.at || a.idx - b.idx,
  priority: (a, b) => a.pr - b.pr || a.at - b.at || a.idx - b.idx
};
const PRIMARY = { fcfs: p => p.at, sjf: p => p.bt, priority: p => p.pr };

function simulate(algoKey, input, quantum) {
  const procs = input.map((p, i) => ({ pid: p.pid, at: p.at, bt: p.bt, pr: p.pr, idx: i }));
  const n = procs.length;
  const byPid = {};
  procs.forEach(p => { byPid[p.pid] = p; });

  const rem = {}, firstStart = {}, done = {};
  procs.forEach(p => { rem[p.pid] = p.bt; });
  const doneOrder = [];
  const announced = new Set();
  let time = 0, running = null, queue = [], cur = null;
  const closedSegs = [];
  const steps = [];
  const isRR = algoKey === "rr";
  const short = ALGOS[algoKey].short;

  const pending = () => procs.filter(p => !announced.has(p.pid)).sort((a, b) => a.at - b.at || a.idx - b.idx);

  function makeRows() {
    return procs.map(p => {
      const ct = done[p.pid] !== undefined ? done[p.pid] : null;
      const fs = firstStart[p.pid] !== undefined ? firstStart[p.pid] : null;
      let status = "notarr";
      if (ct !== null) status = "done";
      else if (running === p.pid) status = "running";
      else if (announced.has(p.pid)) status = "ready";
      return {
        pid: p.pid, at: p.at, bt: p.bt, pr: p.pr, ct, fs, status, rem: rem[p.pid],
        tat: ct !== null ? ct - p.at : null,
        wt: ct !== null ? ct - p.at - p.bt : null,
        rt: fs !== null ? fs - p.at : null
      };
    });
  }

  function averages(rows) {
    const sum = k => rows.reduce((s, r) => s + r[k], 0) / rows.length;
    return { wt: sum("wt"), tat: sum("tat"), rt: sum("rt") };
  }

  function snap(type, text, why, focus) {
    const rows = makeRows();
    const finished = doneOrder.length === n;
    steps.push({
      type, time, text, why, focus: focus || null,
      running, runRem: running !== null ? rem[running] : null,
      queue: queue.slice(),
      waiting: queue.map(pid => ({ pid, waited: time - byPid[pid].at - (byPid[pid].bt - rem[pid]) })),
      completed: doneOrder.slice(),
      notArrived: pending().map(p => p.pid),
      segCount: closedSegs.length,
      cur: cur ? { pid: cur.pid, start: cur.start, end: time } : null,
      rows, finished, avg: finished ? averages(rows) : null
    });
  }

  function tick(t) {
    if (t > time) {
      if (running !== null) rem[running] -= (t - time);
      time = t;
    }
  }

  function arrivalWhy(pid) {
    if (algoKey === "srtf" && running !== null) {
      return byPid[pid].bt < rem[running]
        ? pid + " arrives with burst " + byPid[pid].bt + ", which is shorter than " + running + "'s remaining time (" + rem[running] + "). SRTF will preempt " + running + "."
        : pid + " arrives with burst " + byPid[pid].bt + ", which is not shorter than " + running + "'s remaining time (" + rem[running] + "), so " + running + " keeps the CPU.";
    }
    if (isRR) return pid + " joins the end of the ready queue and waits for its turn. Processes that arrive during a time slice are queued before the running process comes back.";
    if (running !== null) return pid + " is now ready, but " + short + " is non-preemptive, so " + running + " keeps the CPU until it finishes.";
    return pid + " is ready. The CPU is free, so the scheduler can choose a process now.";
  }

  /* Move the clock to time `to`, announcing every arrival on the way */
  function advance(to) {
    const arrivals = pending().filter(p => p.at <= to);
    for (const p of arrivals) {
      tick(p.at);
      announced.add(p.pid);
      queue.push(p.pid);
      snap("arrive", p.pid + " arrives at time " + p.at + " and enters the ready queue.", arrivalWhy(p.pid), p.pid);
    }
    tick(to);
  }

  function goIdle() {
    const next = pending()[0];
    cur = { pid: "IDLE", start: time };
    running = null;
    snap("idle", "CPU becomes idle at time " + time + ".",
      "No process is available in the ready queue. The CPU is idle until the next process arrives (" + next.pid + " at time " + next.at + ").");
    advance(next.at);
    closedSegs.push({ pid: "IDLE", start: cur.start, end: time });
    cur = null;
  }

  function nonPreemptiveWhy(pick, cands) {
    if (cands.length === 1) return pick.pid + " is the only process in the ready queue, so it was selected.";
    const f = {
      fcfs: p => p.pid + " (AT=" + p.at + ")",
      sjf: p => p.pid + " (BT=" + p.bt + ")",
      priority: p => p.pid + " (Priority=" + p.pr + ")"
    }[algoKey];
    const tied = cands.filter(c => PRIMARY[algoKey](c) === PRIMARY[algoKey](pick));
    const names = tied.map(t => t.pid).join(", ");
    const sameAt = tied.every(t => t.at === tied[0].at);
    const tieNote = tied.length > 1
      ? (algoKey === "fcfs" ? " Arrival times were equal, so input order decided."
        : " " + names + " were tied, so " + (sameAt ? "input order" : "the earlier arrival time") + " decided.")
      : "";
    let reason;
    if (algoKey === "fcfs") reason = pick.pid + " arrived before the other available processes (AT=" + pick.at + "), so it was selected first." + tieNote;
    else if (algoKey === "sjf") reason = pick.pid + " has the shortest Burst Time (" + pick.bt + ") among the available processes, so it was selected." + tieNote;
    else reason = pick.pid + " has the highest priority because it has the smallest priority number (" + pick.pr + ")." + tieNote;
    return "Available: " + cands.map(f).join(", ") + ". " + reason;
  }

  /* ---- start ---- */
  snap("init", "Ready to simulate. Press Start or Next Step.", "Nothing has happened yet. The scheduler will make its first decision once a process has arrived.");
  advance(0);

  if (algoKey === "srtf") {
    /* Preemptive SJF. After every arrival or completion the scheduler
       re-decides. The running process wins ties so it is not interrupted
       needlessly; then earlier arrival; then input order. */
    while (doneOrder.length < n) {
      if (running === null && !queue.length) { goIdle(); continue; }
      const cands = (running !== null ? [running] : []).concat(queue).map(pid => byPid[pid]);
      const pick = cands.slice().sort((a, b) =>
        rem[a.pid] - rem[b.pid] || (b.pid === running) - (a.pid === running) || a.at - b.at || a.idx - b.idx)[0];
      if (pick.pid !== running) {
        const old = running;
        if (old !== null) {
          closedSegs.push({ pid: old, start: cur.start, end: time });
          cur = null; running = null;
          queue.push(old);
          snap("preempt", old + " is preempted at time " + time + " with " + rem[old] + " unit(s) remaining.",
            pick.pid + " has remaining time " + rem[pick.pid] + ", strictly less than " + old + "'s remaining time " + rem[old] + ". " + old + " returns to the ready queue with its updated remaining time.", old);
        }
        queue = queue.filter(pid => pid !== pick.pid);
        running = pick.pid;
        if (firstStart[pick.pid] === undefined) firstStart[pick.pid] = time;
        cur = { pid: pick.pid, start: time };
        const others = cands.filter(c => c.pid !== pick.pid);
        const tied = others.filter(c => rem[c.pid] === rem[pick.pid]);
        const why = others.length === 0
          ? pick.pid + " is the only process available, so it was selected."
          : "Remaining times: " + cands.map(c => c.pid + " (" + rem[c.pid] + ")").join(", ") + ". " + pick.pid + " has the shortest remaining time (" + rem[pick.pid] + "), so it was selected." +
            (tied.length ? " " + tied.map(t => t.pid).join(", ") + " had the same remaining time, so the earlier arrival (then input order) decided." : "");
        snap("select", "CPU " + (old !== null ? "switches to " : "selects ") + pick.pid + " at time " + time + " (remaining " + rem[pick.pid] + ").", why, pick.pid);
      }
      const nextArrival = pending().length ? pending()[0].at : Infinity;
      advance(time + Math.min(rem[running], nextArrival - time));
      if (rem[running] === 0) {
        const pid = running;
        closedSegs.push({ pid, start: cur.start, end: time });
        cur = null; done[pid] = time; doneOrder.push(pid); running = null;
        const r = makeRows().find(x => x.pid === pid);
        snap("complete", pid + " completes at time " + time + ".",
          "Its remaining time reached 0. CT=" + r.ct + ", TAT=" + r.ct + "-" + r.at + "=" + r.tat + ", WT=" + r.tat + "-" + r.bt + "=" + r.wt + ".", pid);
      }
    }
  } else if (!isRR) {
    while (doneOrder.length < n) {
      if (!queue.length) { goIdle(); continue; }
      const cands = queue.map(pid => byPid[pid]);
      const pick = cands.slice().sort(COMPARE[algoKey])[0];
      queue = queue.filter(pid => pid !== pick.pid);
      running = pick.pid;
      firstStart[pick.pid] = time;
      cur = { pid: pick.pid, start: time };
      snap("select", "CPU selects " + pick.pid + " and starts executing it at time " + time + " (burst " + pick.bt + ").", nonPreemptiveWhy(pick, cands), pick.pid);
      advance(time + pick.bt);
      closedSegs.push({ pid: pick.pid, start: cur.start, end: time });
      cur = null;
      done[pick.pid] = time;
      doneOrder.push(pick.pid);
      running = null;
      const r = makeRows().find(x => x.pid === pick.pid);
      snap("complete", pick.pid + " completes at time " + time + ".",
        pick.pid + " ran without interruption for its full burst time (" + pick.bt + "). CT=" + r.ct + ", TAT=" + r.ct + "-" + r.at + "=" + r.tat + ", WT=" + r.tat + "-" + r.bt + "=" + r.wt + ".", pick.pid);
    }
  } else {
    while (doneOrder.length < n) {
      if (!queue.length) { goIdle(); continue; }
      const pid = queue.shift();
      const slice = Math.min(quantum, rem[pid]);
      running = pid;
      if (firstStart[pid] === undefined) firstStart[pid] = time;
      cur = { pid, start: time };
      snap("select", "CPU takes " + pid + " from the front of the ready queue and runs it for " + slice + " time unit(s).",
        pid + " is at the front of the ready queue, so it gets the CPU next. It may run for at most one time quantum (q=" + quantum + ")" +
        (rem[pid] < quantum ? " but it needs only " + rem[pid] + "." : "."), pid);
      advance(time + slice);
      closedSegs.push({ pid, start: cur.start, end: time });
      cur = null;
      if (rem[pid] === 0) {
        done[pid] = time;
        doneOrder.push(pid);
        running = null;
        const r = makeRows().find(x => x.pid === pid);
        snap("complete", pid + " completes at time " + time + ".",
          pid + (slice < quantum ? " needed less than a full quantum, so it finished early and the CPU moves on." : " finished exactly at the end of its time slice.") +
          " CT=" + r.ct + ", TAT=" + r.ct + "-" + r.at + "=" + r.tat + ", WT=" + r.tat + "-" + r.bt + "=" + r.wt + ".", pid);
      } else {
        queue.push(pid);
        running = null;
        snap("quantum", "Time quantum expired for " + pid + " at time " + time + ". " + pid + " has " + rem[pid] + " unit(s) left and moves to the end of the ready queue.",
          pid + " received the CPU for one time quantum. Since it was not completed, it was moved to the end of the ready queue.", pid);
      }
    }
  }

  const last = steps[steps.length - 1];
  const a = last.avg;
  snap("finish", "All processes completed at time " + time + ".",
    "Simulation finished. Average WT = " + a.wt.toFixed(2) + ", average TAT = " + a.tat.toFixed(2) + ", average RT = " + a.rt.toFixed(2) + ".");
  return { algo: algoKey, steps, segs: closedSegs, final: steps[steps.length - 1] };
}

/* Allow Node.js testing without a browser */
if (typeof module !== "undefined") module.exports = { simulate, ALGOS, ALGO_ORDER };

/* =====================================================================
   PART 2 - USER INTERFACE
   ===================================================================== */
if (typeof document !== "undefined") {

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = v => (v === null || v === undefined ? "-" : (Number.isInteger(v) ? String(v) : v.toFixed(2)));
const PALETTE = ["#8B5CF6", "#3B82F6", "#06B6D4", "#16A34A", "#E11D48", "#DB2777", "#DC2626", "#0D9488", "#65A30D", "#0EA5E9", "#4F46E5", "#C026D3", "#0891B2", "#B45309", "#7C3AED"];
const SPEEDS = { slow: 1500, normal: 800, fast: 250 };
const MAX_PROCESSES = 15, MAX_TIME = 1000;
const SAMPLE = [
  { pid: "P1", at: 0, bt: 7, pr: 2 },
  { pid: "P2", at: 2, bt: 4, pr: 1 },
  { pid: "P3", at: 4, bt: 1, pr: 3 },
  { pid: "P4", at: 5, bt: 4, pr: 2 }
];

const state = {
  procs: [], algo: "fcfs", quantum: 2, sims: {},
  selectedPid: null, editingPid: null, explainPid: null,
  playing: false, timer: null, compareOn: false, charts: {}
};

/* ---------- helpers ---------- */
const procColor = pid => {
  const i = state.procs.findIndex(p => p.pid === pid);
  return PALETTE[(i < 0 ? 0 : i) % PALETTE.length];
};

function getSim() {
  if (!state.procs.length) return null;
  if (!state.sims[state.algo]) {
    state.sims[state.algo] = { run: simulate(state.algo, state.procs, state.quantum), idx: 0 };
  }
  return state.sims[state.algo];
}

function stopTimer() {
  state.playing = false;
  clearTimeout(state.timer);
}

/* Called whenever the dataset or quantum changes */
function dataChanged() {
  stopTimer();
  state.sims = {};
  if (state.explainPid && !state.procs.some(p => p.pid === state.explainPid)) state.explainPid = null;
  renderAll();
  if (state.compareOn) renderCompare();
}

/* ---------- process form ---------- */
function setMsg(text, kind) {
  const m = $("formMsg");
  m.textContent = text || "";
  m.className = "msg" + (kind ? " " + kind : "");
}

function readForm() {
  const pid = $("fPid").value.trim();
  const at = $("fAt").value.trim(), bt = $("fBt").value.trim(), pr = $("fPr").value.trim();
  if (!pid || !at || !bt || !pr) return { error: "Please fill in all four fields: Process ID, Arrival Time, Burst Time and Priority." };
  if (!/^[A-Za-z0-9_-]+$/.test(pid)) return { error: "Process ID may only contain letters, numbers, underscore and hyphen." };
  if (state.procs.some(p => p.pid.toLowerCase() === pid.toLowerCase() && p.pid !== state.editingPid)) return { error: "Process ID \"" + pid + "\" already exists. Each Process ID must be unique." };
  if (!/^\d+$/.test(at)) return { error: "Arrival Time must be a non-negative whole number (0, 1, 2, ...)." };
  if (!/^[1-9]\d*$/.test(bt)) return { error: "Burst Time must be a positive whole number (1, 2, 3, ...)." };
  if (!/^-?\d+$/.test(pr)) return { error: "Priority must be a whole number." };
  if (+at > MAX_TIME || +bt > MAX_TIME) return { error: "Arrival Time and Burst Time can be at most " + MAX_TIME + " in this simulator." };
  return { value: { pid, at: +at, bt: +bt, pr: +pr } };
}

function clearForm() {
  ["fPid", "fAt", "fBt", "fPr"].forEach(id => { $(id).value = ""; });
  $("btnAdd").textContent = "Add Process";
  state.editingPid = null;
}

function addOrSave() {
  const r = readForm();
  if (r.error) return setMsg(r.error, "error");
  if (state.editingPid) {
    const i = state.procs.findIndex(p => p.pid === state.editingPid);
    state.procs[i] = r.value;
    state.selectedPid = r.value.pid;
    setMsg("Process " + r.value.pid + " updated.", "ok");
  } else {
    if (state.procs.length >= MAX_PROCESSES) return setMsg("You can add at most " + MAX_PROCESSES + " processes.", "error");
    state.procs.push(r.value);
    setMsg("Process " + r.value.pid + " added.", "ok");
  }
  clearForm();
  dataChanged();
}

function startEdit() {
  const p = state.procs.find(x => x.pid === state.selectedPid);
  if (!p) return setMsg("Click a row in the process table first, then press Edit Process.", "error");
  state.editingPid = p.pid;
  $("fPid").value = p.pid; $("fAt").value = p.at; $("fBt").value = p.bt; $("fPr").value = p.pr;
  $("btnAdd").textContent = "Save Changes";
  setMsg("Editing " + p.pid + ". Change the values and press Save Changes.", "ok");
}

function deleteSelected() {
  const p = state.procs.find(x => x.pid === state.selectedPid);
  if (!p) return setMsg("Click a row in the process table first, then press Delete Process.", "error");
  state.procs = state.procs.filter(x => x.pid !== p.pid);
  state.selectedPid = null;
  if (state.editingPid === p.pid) clearForm();
  setMsg("Process " + p.pid + " deleted.", "ok");
  dataChanged();
}

function readQuantum() {
  const v = $("quantum").value.trim();
  if (!/^[1-9]\d*$/.test(v) || +v > MAX_TIME) {
    setMsg("Time Quantum must be a positive whole number (at most " + MAX_TIME + ").", "error");
    $("quantum").value = state.quantum;
    return;
  }
  state.quantum = +v;
  setMsg("Time quantum set to " + v + ".", "ok");
  dataChanged();
}

/* ---------- render: process table, cards, dashboard ---------- */
function renderProcTable() {
  let h = "<thead><tr><th>PID</th><th>AT</th><th>BT</th><th>Priority</th></tr></thead><tbody>";
  if (!state.procs.length) h += '<tr><td colspan="4" class="na">No processes yet. Add one or load the sample data.</td></tr>';
  state.procs.forEach(p => {
    h += '<tr class="clickable' + (p.pid === state.selectedPid ? " sel" : "") + '" data-pid="' + esc(p.pid) + '">' +
      '<td><span class="dot" style="background:' + procColor(p.pid) + '"></span>' + esc(p.pid) + "</td><td>" + p.at + "</td><td>" + p.bt + "</td><td>" + p.pr + "</td></tr>";
  });
  $("procTable").innerHTML = h + "</tbody>";
}

function renderCards() {
  $("algoCards").innerHTML = ALGO_ORDER.map(k => {
    const a = ALGOS[k];
    return '<button class="algo-card' + (k === state.algo ? " active" : "") + '" data-algo="' + k + '" style="--c:' + a.color + '">' +
      "<h3>" + a.label + '</h3><span class="tag">' + a.type + " Scheduling</span><p>" + a.desc + "</p></button>";
  }).join("");
}

function renderBanner() {
  const a = ALGOS[state.algo];
  $("algoBanner").innerHTML = "<strong>" + a.label + " - " + a.name + "</strong><p>" + a.desc +
    (state.algo === "rr" ? " Current time quantum: " + state.quantum + "." : "") + "</p>";
  document.documentElement.style.setProperty("--accent-now", a.color);
}

/* ---------- render: Gantt ---------- */
function ganttHTML(segs, cur, colorFn) {
  const all = segs.slice();
  if (cur) all.push({ pid: cur.pid, start: cur.start, end: cur.end, live: true });
  if (!all.length) return '<p class="empty">The Gantt chart will build here, block by block, as the simulation runs.</p>';
  return '<div class="gantt">' + all.map((s, i) => {
    const dur = s.end - s.start;
    const w = Math.min(420, Math.max(46, dur * 22));
    const idle = s.pid === "IDLE";
    return '<div class="seg" style="width:' + w + 'px"><div class="blk' + (idle ? " idle" : "") + (s.live ? " live" : "") +
      '" style="background:' + (idle ? "" : colorFn(s.pid)) + '" title="' + (idle ? "CPU Idle" : esc(s.pid)) + ": " + s.start + " to " + s.end + '">' +
      (idle ? "Idle" : esc(s.pid)) + '</div><span class="t0">' + s.start + "</span>" +
      (i === all.length - 1 ? '<span class="t1">' + s.end + "</span>" : "") + "</div>";
  }).join("") + "</div>";
}

/* ---------- render: calculation table ---------- */
const STATUS_COLOR = { running: "var(--blue)", ready: "var(--orange)", done: "var(--green)", notarr: "var(--grey)" };

function calcTableHTML(rows, avg, selectable, showRem) {
  const remTh = showRem ? "<th>Remaining BT</th>" : "";
  let h = '<table class="tbl"><thead><tr><th>PID</th><th>AT</th><th>BT</th>' + remTh + '<th>Priority</th><th>CT</th><th>TAT</th><th>WT</th><th>RT</th></tr></thead><tbody>';
  rows.forEach(r => {
    const c = v => (v === null ? '<td class="na">-</td>' : "<td>" + v + "</td>");
    h += "<tr" + (selectable ? ' class="clickable' + (r.pid === state.explainPid ? " sel" : "") + '" data-pid="' + esc(r.pid) + '"' : "") + '><td><span class="dot" style="background:' + STATUS_COLOR[r.status] + '"></span>' +
      esc(r.pid) + "</td><td>" + r.at + "</td><td>" + r.bt + "</td>" + (showRem ? "<td>" + r.rem + "</td>" : "") + "<td>" + r.pr + "</td>" + c(r.ct) + c(r.tat) + c(r.wt) + c(r.rt) + "</tr>";
  });
  if (avg) h += '<tr class="avg"><td>Average</td><td colspan="' + (showRem ? 5 : 4) + '"></td><td>' + avg.tat.toFixed(2) + "</td><td>" + avg.wt.toFixed(2) + "</td><td>" + avg.rt.toFixed(2) + "</td></tr>";
  return h + "</tbody></table>";
}

function explainHTML(row) {
  if (!row) return '<p class="pending">Select a process in the calculation table to see how its values are worked out.</p>';
  let h = "<p><strong>" + esc(row.pid) + "</strong></p><code>AT = " + row.at + "<br>BT = " + row.bt + "</code>";
  if (row.ct === null) {
    h += '<p class="pending">' + (row.fs === null
      ? "This process has not started yet, so RT, CT, TAT and WT are not available."
      : "This process has started but not finished. CT, TAT and WT appear when it completes.") + "</p>";
  }
  if (row.fs !== null) h += "<code>RT = First Start Time - AT<br>RT = " + row.fs + " - " + row.at + " = " + row.rt + "</code>";
  if (row.ct !== null) {
    h += "<code>CT = " + row.ct + "</code><code>TAT = CT - AT<br>TAT = " + row.ct + " - " + row.at + " = " + row.tat + "</code>" +
      "<code>WT = TAT - BT<br>WT = " + row.tat + " - " + row.bt + " = " + row.wt + "</code>";
  }
  return h;
}

/* ---------- render: live simulation ---------- */
function chip(pid, cls, extra, moved) {
  return '<span class="chip ' + cls + (moved ? " moved" : "") + '">' + esc(pid) + (extra ? "<small>" + extra + "</small>" : "") + "</span>";
}

function renderSim() {
  const sim = getSim();
  const step = sim ? sim.run.steps[sim.idx] : null;
  const a = ALGOS[state.algo];

  /* dashboard */
  $("dTotal").textContent = state.procs.length;
  $("dAlgo").textContent = a.short;
  $("dAlgo").style.color = a.color;
  $("dTime").textContent = step ? step.time : 0;
  $("dRunning").textContent = step && step.running ? step.running : "Idle";
  $("dWT").textContent = step && step.avg ? step.avg.wt.toFixed(2) : "-";
  $("dTAT").textContent = step && step.avg ? step.avg.tat.toFixed(2) : "-";

  if (!sim) {
    $("cpuPanel").innerHTML = '<p class="empty">Add processes or press Load Sample Data to begin.</p>';
    $("whyPanel").innerHTML = '<p class="empty">Explanations will appear here after each scheduling decision.</p>';
    $("eventLog").innerHTML = "";
    $("ganttBox").innerHTML = ganttHTML([], null, procColor);
    $("calcBox").innerHTML = '<p class="empty">No processes yet.</p>';
    $("explainBox").innerHTML = explainHTML(null);
    $("progressBar").style.width = "0";
    updateControls();
    return;
  }

  /* CPU panel */
  const run = step.running;
  const runRow = run ? step.rows.find(r => r.pid === run) : null;
  let cpu = '<div class="cpu-box' + (run ? " busy" : "") + '"><span class="cpu-label">CPU</span>' +
    (run ? chip(run, "running", "") + '<span class="cpu-info">Remaining burst: ' + step.runRem + " of " + runRow.bt + "</span>"
      : (step.finished ? '<span class="cpu-info">All processes are done.</span>' : chip("Idle", "notarr", "") + '<span class="cpu-info">No process is using the CPU right now.</span>')) +
    '</div><div class="group"><div class="group-title">Ready queue (front on the left, back on the right)</div><div class="chips">' +
    (step.queue.length ? step.queue.map(pid => chip(pid, "ready", "", (step.type === "quantum" || step.type === "preempt") && pid === step.focus)).join("") : '<span class="queue-end">empty</span>') +
    '</div></div><div class="group"><div class="group-title">Waiting processes (time waited so far)</div><div class="chips">' +
    (step.waiting.length ? step.waiting.map(w => chip(w.pid, "ready", "waited " + w.waited)).join("") : '<span class="queue-end">none</span>') +
    '</div></div><div class="group"><div class="group-title">Completed processes</div><div class="chips">' +
    (step.completed.length ? step.completed.map(pid => chip(pid, "done", "")).join("") : '<span class="queue-end">none</span>') +
    '</div></div><div class="group"><div class="group-title">Not yet arrived</div><div class="chips">' +
    (step.notArrived.length ? step.notArrived.map(pid => chip(pid, "notarr", "AT " + step.rows.find(r => r.pid === pid).at)).join("") : '<span class="queue-end">none</span>') + "</div></div>";
  $("cpuPanel").innerHTML = cpu;

  /* why + log */
  $("whyPanel").innerHTML = '<div class="evt">' + esc(step.text) + "</div><div>" + esc(step.why) + "</div>";
  const recent = sim.run.steps.slice(Math.max(1, sim.idx - 5), sim.idx + 1).reverse();
  $("eventLog").innerHTML = sim.idx === 0 ? "" : recent.map(s => "<li>t=" + s.time + ": " + esc(s.text) + "</li>").join("");

  /* Gantt - only the segments that exist at this step */
  const box = $("ganttBox");
  box.innerHTML = ganttHTML(sim.run.segs.slice(0, step.segCount), step.cur, procColor);
  box.scrollLeft = box.scrollWidth;

  /* calculation table + explanation */
  $("calcBox").innerHTML = calcTableHTML(step.rows, step.avg, true, state.algo === "srtf") +
    (step.avg ? '<p class="hint">Average TAT = ' + step.avg.tat.toFixed(2) + ", Average WT = " + step.avg.wt.toFixed(2) + ", Average RT = " + step.avg.rt.toFixed(2) + "</p>" : "");
  $("explainBox").innerHTML = explainHTML(step.rows.find(r => r.pid === state.explainPid));

  $("progressBar").style.width = (sim.idx / (sim.run.steps.length - 1) * 100) + "%";
  updateControls();
}

function updateControls() {
  const sim = getSim();
  const has = !!sim;
  const atStart = has && sim.idx === 0;
  const atEnd = has && sim.idx === sim.run.steps.length - 1;
  $("btnStart").disabled = !(has && !state.playing && atStart);
  $("btnPause").disabled = !state.playing;
  $("btnResume").disabled = !(has && !state.playing && !atStart && !atEnd);
  $("btnNext").disabled = !(has && !state.playing && !atEnd);
  $("btnReset").disabled = !(has && (sim.idx > 0 || state.playing));
  $("btnCompare").disabled = !has;
}

function renderAll() {
  renderProcTable();
  renderCards();
  renderBanner();
  renderSim();
}

/* ---------- playback ---------- */
function nextStep() {
  const sim = getSim();
  if (sim && sim.idx < sim.run.steps.length - 1) sim.idx++;
  renderSim();
}

function schedule() {
  clearTimeout(state.timer);
  state.timer = setTimeout(() => {
    const sim = getSim();
    if (!state.playing || !sim) return;
    nextStep();
    if (sim.idx >= sim.run.steps.length - 1) { state.playing = false; updateControls(); }
    else schedule();
  }, SPEEDS[$("speed").value]);
}

function play() {
  if (!getSim()) return;
  state.playing = true;
  updateControls();
  schedule();
}

function resetSim() {
  stopTimer();
  const sim = getSim();
  if (sim) sim.idx = 0;
  renderSim();
}

/* ---------- compare all ---------- */
function winners(results, metric) {
  const vals = ALGO_ORDER.map(k => results[k].final.avg[metric]);
  const min = Math.min.apply(null, vals);
  return ALGO_ORDER.filter((k, i) => Math.abs(vals[i] - min) < 1e-9);
}

function buildConclusion(results) {
  const metrics = [["wt", "average waiting time"], ["tat", "average turnaround time"], ["rt", "average response time"]];
  const parts = metrics.map(([m, name]) => {
    const w = winners(results, m);
    const v = results[w[0]].final.avg[m].toFixed(2);
    if (w.length === ALGO_ORDER.length) return "all " + ALGO_ORDER.length + " algorithms tie for " + name + " (" + v + ")";
    if (w.length > 1) return w.map(k => ALGOS[k].short).join(" and ") + " tie for the lowest " + name + " (" + v + ")";
    return ALGOS[w[0]].short + " gives the lowest " + name + " (" + v + ")";
  });
  const sj = results.sjf.final.avg.wt, sr = results.srtf.final.avg.wt;
  const srtfNote = Math.abs(sj - sr) < 1e-9
    ? "On this dataset SRTF and SJF have the same average waiting time (" + sr.toFixed(2) + ")."
    : "On this dataset SRTF's average waiting time (" + sr.toFixed(2) + ") is " + (sr < sj ? "lower" : "higher") + " than SJF's (" + sj.toFixed(2) + ").";
  return "<p>According to the current process dataset (" + state.procs.length + " process" + (state.procs.length > 1 ? "es" : "") +
    ", Round Robin time quantum = " + state.quantum + "), " + parts.join("; ") + ".</p>" +
    "<p>Round Robin shares the CPU in fixed time slices, so processes get their first turn early. That usually helps response time and fairness in interactive systems, but it can raise waiting and turnaround time and adds context switches.</p>" +
    "<p>" + srtfNote + " SRTF is the preemptive version of SJF: it can switch away from a running process whenever a process with a shorter remaining time arrives. That often helps short jobs, but it causes more context switches and long jobs can starve.</p>" +
    "<p>SJF tends to give a low average waiting time among non-preemptive methods, but long jobs may wait a long time. FCFS is simple and fair by arrival order, but a long job can delay everyone behind it. Priority scheduling suits systems where some tasks matter more, but low-priority processes can starve.</p>" +
    "<p>Different algorithms suit different scheduling goals, so no single algorithm is best for every dataset. Change the processes or the quantum and the result will change.</p>";
}

/* ---------- PDF report data bridge ----------
   Exposes fresh calculations from the same scheduling engine used by the UI.
   report.js reads this object; no sample or hard-coded result values are used.
*/
window.CPUReportData = {
  hasProcs: () => state.procs.length > 0,
  currentAlgo: () => state.algo,
  forAlgorithm: key => {
    if (!ALGO_ORDER.includes(key)) throw new Error("Unknown scheduling algorithm: " + key);
    if (!state.procs.length) throw new Error("Add processes first.");
    const run = simulate(key, state.procs, state.quantum);
    return {
      key,
      algo: ALGOS[key],
      procs: state.procs.map(p => ({ pid: p.pid, at: p.at, bt: p.bt, pr: p.pr })),
      quantum: state.quantum,
      rows: run.final.rows.map(r => ({ ...r })),
      avg: { ...run.final.avg },
      segs: run.segs.map(s => ({ ...s })),
      colors: Object.fromEntries(state.procs.map((p, i) => [p.pid, PALETTE[i % PALETTE.length]]))
    };
  },
  all: () => ALGO_ORDER.map(key => window.CPUReportData.forAlgorithm(key)),
  conclusionText: () => {
    const html = buildConclusion(Object.fromEntries(ALGO_ORDER.map(k => [k, simulate(k, state.procs, state.quantum)])));
    const holder = document.createElement("div");
    holder.innerHTML = html;
    return holder.textContent || "";
  }
};

function drawChart(id, metric, title, results) {
  const canvas = $(id);
  if (typeof Chart === "undefined") {
    canvas.style.display = "none";
    if (!canvas.parentNode.querySelector(".empty")) canvas.parentNode.insertAdjacentHTML("beforeend", '<p class="empty">Chart.js could not load. Check your internet connection and refresh.</p>');
    return;
  }
  if (state.charts[id]) state.charts[id].destroy();
  state.charts[id] = new Chart(canvas, {
    type: "bar",
    data: {
      labels: ALGO_ORDER.map(k => ALGOS[k].short),
      datasets: [{ label: title, data: ALGO_ORDER.map(k => +results[k].final.avg[metric].toFixed(2)), backgroundColor: ALGO_ORDER.map(k => ALGOS[k].color), borderRadius: 8 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { color: "#94A3B8" }, grid: { color: "#263046" }, title: { display: true, text: "Time units", color: "#94A3B8" } },
        x: { ticks: { color: "#F8FAFC" }, grid: { display: false } }
      }
    }
  });
}

function renderCompare() {
  if (!state.procs.length) {
    $("compareOut").hidden = true;
    return;
  }
  const results = {};
  ALGO_ORDER.forEach(k => { results[k] = simulate(k, state.procs, state.quantum); });
  $("compareOut").hidden = false;
  $("compareHint").textContent = "All " + ALGO_ORDER.length + " algorithms ran on the same " + state.procs.length + " process(es). Round Robin time quantum = " + state.quantum + ".";

  const metrics = ["wt", "tat", "rt"];
  const win = {};
  metrics.forEach(m => { win[m] = winners(results, m); });
  let t = '<table class="tbl"><thead><tr><th>Algorithm</th><th>Scheduling Type</th><th>Average WT</th><th>Average TAT</th><th>Average RT</th></tr></thead><tbody>';
  ALGO_ORDER.forEach(k => {
    const a = ALGOS[k];
    t += '<tr><td><span class="dot" style="background:' + a.color + '"></span>' + a.label + "</td><td>" + a.type + "</td>" +
      metrics.map(m => '<td class="' + (win[m].includes(k) ? "best" : "") + '">' + results[k].final.avg[m].toFixed(2) + "</td>").join("") + "</tr>";
  });
  t += '<tr class="best-row"><td>Best</td><td></td>' + metrics.map(m =>
    "<td>" + (win[m].length === ALGO_ORDER.length ? "Tie: all " + ALGO_ORDER.length : win[m].length > 1 ? "Tie: " + win[m].map(k => ALGOS[k].short).join(", ") : ALGOS[win[m][0]].short) + "</td>").join("") + "</tr></tbody></table>";
  $("cmpTable").innerHTML = t;

  drawChart("chWT", "wt", "Average Waiting Time", results);
  drawChart("chTAT", "tat", "Average Turnaround Time", results);
  drawChart("chRT", "rt", "Average Response Time", results);
  $("conclusion").innerHTML = buildConclusion(results);

  $("cmpDetails").innerHTML = '<div class="cmp-detail">' + ALGO_ORDER.map(k => {
    const a = ALGOS[k], f = results[k].final;
    return '<div class="card" style="border-top:4px solid ' + a.color + '"><h3>' + a.label + "</h3>" +
      '<div class="gantt-scroll">' + ganttHTML(results[k].segs, null, procColor) + "</div>" +
      '<div class="table-wrap">' + calcTableHTML(f.rows, f.avg, false, k === "srtf") + "</div></div>";
  }).join("") + "</div>";
}

/* ---------- learning content ---------- */
const EX_TABLE = '<div class="mini table-wrap"><table class="tbl"><thead><tr><th>PID</th><th>AT</th><th>BT</th><th>CT</th><th>TAT</th><th>WT</th><th>RT</th></tr></thead><tbody>' +
  "<tr><td>P1</td><td>0</td><td>3</td><td>3</td><td>3</td><td>0</td><td>0</td></tr>" +
  "<tr><td>P2</td><td>1</td><td>2</td><td>5</td><td>4</td><td>2</td><td>2</td></tr></tbody></table></div>";
const EX_GANTT = '<div class="mini">' + ganttHTML([{ pid: "P1", start: 0, end: 3 }, { pid: "P2", start: 3, end: 5 }], null, p => (p === "P1" ? "#8B5CF6" : "#3B82F6")) + "</div>";
const EX_IDLE = '<div class="mini">' + ganttHTML([{ pid: "P1", start: 0, end: 2 }, { pid: "IDLE", start: 2, end: 5 }, { pid: "P2", start: 5, end: 7 }], null, p => (p === "P1" ? "#8B5CF6" : "#3B82F6")) + "</div>";
const EX_SRTF = '<div class="mini">' + ganttHTML([{ pid: "P1", start: 0, end: 2 }, { pid: "P2", start: 2, end: 4 }, { pid: "P1", start: 4, end: 7 }], null, p => (p === "P1" ? "#8B5CF6" : "#3B82F6")) + "<p class=\"hint\">P1 (burst 5) is preempted at time 2 when P2 (burst 2) arrives. P1 then finishes with its remaining 3 units.</p></div>";
const EX_QUEUE = '<div class="chips" style="margin:8px 0">' + chip("P2", "ready", "") + chip("P3", "ready", "") + chip("P4", "ready", "") + '<span class="queue-end">&larr; next to run is on the left</span></div>';

const LEARN = [
  ["1. What is a process?", "A process is a program that is currently running, such as a browser tab or a music player. The operating system gives every process a Process ID (PID) so it can keep track of it."],
  ["2. What is CPU scheduling?", "A CPU core can run only one process at a time, but many processes want it. CPU scheduling is the operating system's way of deciding which process uses the CPU next, and for how long."],
  ["3. What is a ready queue?", "The ready queue is a waiting line of processes that have arrived and are ready to run, but are waiting for the CPU." + EX_QUEUE],
  ["4. What is Arrival Time (AT)?", "The time at which a process enters the system and becomes ready. If P2 arrives at time 1, then AT = 1." + EX_TABLE],
  ["5. What is Burst Time (BT)?", "The total CPU time a process needs to finish. A process with BT = 3 needs 3 time units on the CPU."],
  ["6. What is Completion Time (CT)?", "The clock time at which a process finishes. In the table above, P2 finishes at time 5, so CT = 5."],
  ["7. What is Turnaround Time (TAT)?", "The total time from arrival to completion.<span class=\"formula\">TAT = CT - AT</span>Example: P2 has TAT = 5 - 1 = 4."],
  ["8. What is Waiting Time (WT)?", "The time a process spent waiting in the ready queue instead of running.<span class=\"formula\">WT = TAT - BT</span>Example: P2 has WT = 4 - 2 = 2."],
  ["9. What is Response Time (RT)?", "How long a process waits before it gets the CPU for the first time.<span class=\"formula\">RT = First CPU Start Time - AT</span>Example: P2 first runs at time 3, so RT = 3 - 1 = 2."],
  ["10. What is a Gantt Chart?", "A timeline bar that shows which process used the CPU and when. Each block is one stretch of CPU time, and the numbers below mark when it started and ended." + EX_GANTT],
  ["11. What is Preemptive Scheduling?", "The operating system may interrupt a running process and give the CPU to another one. Round Robin does this when a time quantum ends."],
  ["12. What is Non-Preemptive Scheduling?", "Once a process starts running, it keeps the CPU until it finishes. FCFS, SJF and Non-Preemptive Priority work this way."],
  ["13. What is Time Quantum?", "In Round Robin, the maximum time a process may use the CPU in one turn. With quantum 2, a process with BT = 5 runs 2, then waits at the back of the queue, runs 2 more, waits again, then runs its last 1 unit."],
  ["14. What is CPU Idle Time?", "Time during which no process is ready, so the CPU does nothing. It appears in the Gantt chart as an Idle block, for example when the next process arrives later than the current one finishes." + EX_IDLE],
  ["15. What is SRTF?", "Shortest Remaining Time First is the preemptive version of SJF. Whenever a new process arrives, the scheduler compares its burst time with the running process's <em>remaining</em> time. If the new one is strictly shorter, the CPU switches to it and the old process waits with its remaining time. SJF never switches; SRTF can." + EX_SRTF]
];

const ASSUMPTIONS = [
  "A smaller priority number means a higher priority.",
  "Processes with equal Arrival Time follow input order.",
  "SJF uses Burst Time to select the next available process.",
  "SJF is non-preemptive, not SRTF.",
  "Priority Scheduling is non-preemptive.",
  "SRTF is preemptive: a running process is interrupted only when a newly available process has a strictly smaller remaining time. If remaining times tie, the running process continues; otherwise the earlier arrival, then input order, wins.",
  "FCFS is based on Arrival Time and is not priority-based.",
  "Round Robin uses a user-defined Time Quantum. Processes that arrive during a time slice (or exactly when it ends) are queued before the unfinished running process returns to the queue.",
  "Response Time is the first CPU start time minus Arrival Time.",
  "Waiting Time = Turnaround Time - Burst Time.",
  "Turnaround Time = Completion Time - Arrival Time.",
  "CPU idle time is included in the Gantt chart.",
  "All comparison algorithms use the same input process dataset.",
  "Context-switch time is zero, and all values are whole numbers (Arrival and Burst Time up to " + MAX_TIME + ", at most " + MAX_PROCESSES + " processes). Priority is required for every process so every algorithm can run on the same data."
];

function renderStatic() {
  $("learnGrid").innerHTML = LEARN.map(([t, body]) => '<div class="card"><h3>' + t + "</h3><p>" + body + "</p></div>").join("");
  $("assumptionList").innerHTML = ASSUMPTIONS.map(a => "<li>" + a + "</li>").join("");
}

/* ---------- events ---------- */
function bindEvents() {
  $("btnAdd").addEventListener("click", addOrSave);
  $("btnEdit").addEventListener("click", startEdit);
  $("btnDelete").addEventListener("click", deleteSelected);
  $("btnClear").addEventListener("click", () => {
    state.procs = []; state.selectedPid = null; state.explainPid = null; clearForm();
    setMsg("All processes cleared.", "ok");
    dataChanged();
  });
  $("btnSample").addEventListener("click", () => {
    state.procs = SAMPLE.map(p => ({ ...p }));
    state.quantum = 2; $("quantum").value = 2;
    state.selectedPid = null; state.explainPid = null; clearForm();
    setMsg("Sample data loaded (Round Robin quantum = 2).", "ok");
    dataChanged();
  });
  ["fPid", "fAt", "fBt", "fPr"].forEach(id => $(id).addEventListener("keydown", e => { if (e.key === "Enter") addOrSave(); }));
  $("quantum").addEventListener("change", readQuantum);

  $("procTable").addEventListener("click", e => {
    const tr = e.target.closest("tr[data-pid]");
    if (!tr) return;
    state.selectedPid = tr.dataset.pid;
    renderProcTable();
  });
  $("algoCards").addEventListener("click", e => {
    const b = e.target.closest("[data-algo]");
    if (!b || b.dataset.algo === state.algo) return;
    stopTimer();
    state.algo = b.dataset.algo;
    renderAll();
  });
  $("calcBox").addEventListener("click", e => {
    const tr = e.target.closest("tr[data-pid]");
    if (!tr) return;
    state.explainPid = tr.dataset.pid;
    renderSim();
  });

  $("btnStart").addEventListener("click", play);
  $("btnResume").addEventListener("click", play);
  $("btnPause").addEventListener("click", () => { stopTimer(); updateControls(); });
  $("btnNext").addEventListener("click", nextStep);
  $("btnReset").addEventListener("click", resetSim);
  $("btnCompare").addEventListener("click", () => {
    state.compareOn = true;
    renderCompare();
    $("compare").scrollIntoView({ behavior: "smooth" });
  });
}

renderStatic();
bindEvents();
renderAll();

} /* end of browser-only code */
