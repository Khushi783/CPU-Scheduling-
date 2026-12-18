# CPU Scheduling Simulator

An interactive learning and comparison platform for Operating Systems (B.Tech project). It does not just print results: it replays each scheduling decision step by step, so you can watch the ready queue, the Gantt chart and the calculation table change as the algorithm runs.

## Objectives

- Teach how FCFS, SJF, SRTF, Priority and Round Robin choose the next process.
- Show every scheduling event (arrival, selection, idle, quantum expiry, completion) with a plain-English reason.
- Compare all five algorithms on exactly the same data.
- Let students download a professional PDF report of any simulation.

## Technology stack

HTML5, CSS3, vanilla JavaScript, Chart.js (comparison graphs), and jsPDF with jsPDF-AutoTable (PDF reports). The libraries load from a CDN. No framework, no backend and no database. Nothing is stored in the browser.

## Folder structure

```
cpu-scheduler/
  index.html   page structure (dashboard, input, simulator, compare, learn)
  style.css    dark theme and responsive layout
  script.js    Part 1: scheduling engine (no DOM). Part 2: scheduling user interface
  report.js    PDF report download (jsPDF)
  team.js      Meet Our Team section (names and photo paths are written in this file)
  images/      put the four real team photographs here
  README.md    this file
```

The scheduling engine in `script.js` remains the source of truth for every result. `report.js` reads fresh calculated data from its small report-data interface; `team.js` only renders the four static team cards.

`simulate()` in `script.js` is the scheduling engine. It returns a list of steps (events). The interface only draws these steps, so the Gantt chart, queue and tables always come from real algorithm logic.

## How to run (VS Code)

1. Open the project folder in VS Code.
2. Open `index.html`.
3. Right-click and choose **Open with Live Server** (install the "Live Server" extension first if needed).
4. Enter process details, or press **Load Sample Data**.
5. Click an algorithm card.
6. Press **Start** (or **Next Step** to move one event at a time).
7. Watch the Gantt chart and the calculation table.
8. Press **Compare All Algorithms** to compare the results.

An internet connection is needed only for the Chart.js graphs.

## Using the simulator

- **Add Process**: fill PID, AT, BT and Priority, then press Add Process.
- **Edit / Delete**: click a row in the process table, then press Edit Process (change values, then Save Changes) or Delete Process.
- **Time Quantum**: set it under the form; it is used by Round Robin and by the comparison.
- **Controls**: Start, Pause, Resume, Next Step, Reset and a Slow / Normal / Fast speed selector. Each algorithm keeps its own simulation.
- **Calculation steps**: click a row in the live calculation table to see CT, TAT, WT and RT worked out with the real values.
- **Compare All Algorithms**: runs all five algorithms on the same dataset and shows the comparison table, three graphs, every Gantt chart and table, and an automatic conclusion. It refreshes when the data or quantum changes.

## The five algorithms

| Algorithm | Type | Selection rule |
|---|---|---|
| FCFS | Non-Preemptive | Earliest Arrival Time (not priority-based) |
| SJF | Non-Preemptive | Smallest Burst Time among arrived processes (never interrupted) |
| SRTF | Preemptive | Smallest Remaining Time; switches when a new process has a strictly smaller remaining time |
| Priority | Non-Preemptive | Smallest priority number among arrived processes |
| Round Robin | Preemptive | FIFO ready queue, each turn lasts at most one time quantum |

**Preemptive vs Non-Preemptive:** in non-preemptive scheduling a process keeps the CPU until it finishes. In preemptive scheduling the OS can take the CPU away. SJF never interrupts a running process. SRTF is the preemptive version of SJF.

### SJF vs SRTF

| | SJF | SRTF |
|---|---|---|
| Type | Non-Preemptive | Preemptive |
| Compares | Burst Time of arrived processes, only when the CPU is free | Remaining Time, every time a process arrives |
| New shorter process arrives | Waits | Takes the CPU |

On the sample data, SJF gives P1 P3 P2 P4 (average WT 4.00) and SRTF gives P1 P2 P3 P2 P4 P1 (average WT 3.00).

## Formulas

- TAT = CT - AT
- WT = TAT - BT
- RT = First CPU Start Time - AT
- Average = sum of the values / number of processes

## Tie-breaking rules

- **FCFS:** earlier arrival, then input order.
- **SJF:** smaller burst time, then earlier arrival, then input order.
- **SRTF:** smaller remaining time, then earlier arrival, then input order. If the running process is tied for the shortest remaining time, it is **not** interrupted. Only a strictly smaller remaining time causes preemption. Consecutive runs of the same process are merged into one Gantt block.
- **Priority:** smaller priority number, then earlier arrival, then input order.
- Priority convention: **1 is higher than 2**.

## Round Robin queue handling

1. The process at the front of the queue runs for min(quantum, remaining time).
2. Processes that arrive during that slice, or exactly when it ends, join the queue first (by arrival time, then input order).
3. If the running process is unfinished, it then joins the end of the queue.
4. If the queue is empty and processes are still to come, the CPU is idle until the next arrival.

If the only remaining process uses several consecutive slices, each slice is shown as its own block so the quantum is visible.

## Sample input and output

| PID | AT | BT | Priority |
|---|---|---|---|
| P1 | 0 | 7 | 2 |
| P2 | 2 | 4 | 1 |
| P3 | 4 | 1 | 3 |
| P4 | 5 | 4 | 2 |

| Algorithm | Gantt order | Avg WT | Avg TAT | Avg RT |
|---|---|---|---|---|
| FCFS | P1 P2 P3 P4 | 4.75 | 8.75 | 4.75 |
| SJF | P1 P3 P2 P4 | 4.00 | 8.00 | 4.00 |
| Priority | P1 P2 P4 P3 | 5.50 | 9.50 | 5.50 |
| SRTF | P1 P2 P3 P2 P4 P1 | 3.00 | 7.00 | 0.50 |
| Round Robin (q=2) | P1 P2 P1 P3 P2 P4 P1 P4 P1 | 5.00 | 9.00 | 1.50 |

These values are calculated by the program, not stored in it.

## How to test each algorithm

1. Load the sample data and select an algorithm.
2. Press Next Step repeatedly and compare the Gantt chart with the table above.
3. Check the final averages against the table above.
4. Try your own cases: a single process, equal arrival times, equal burst times, equal priorities, a gap between arrivals (CPU idle), large burst times, and different quantum values.

The scheduling engine was also checked outside the browser with Node.js. SRTF was compared with a simple one-unit-at-a-time reference on 3000 random datasets with no differences.

## Limitations and assumptions

- Smaller priority number = higher priority; Priority is required for every process so every algorithm can run on the same data.
- Priority scheduling is non-preemptive; preemptive priority is not included.
- Context-switch time is zero.
- All times are whole numbers: Arrival and Burst Time up to 1000, at most 15 processes, quantum up to 1000.
- Gantt block widths are scaled for readability (capped for long bursts), so they are not exactly proportional to duration. The numbers underneath are exact.
- Chart.js is loaded from a CDN, so the graphs need an internet connection.

## Download PDF Reports

The report buttons create PDFs in your browser using the real results of the scheduling engine. Nothing is uploaded anywhere, and no values are hardcoded.

**Download PDF Report** buttons are visible in the simulator for FCFS, SJF, SRTF, Priority and Round Robin. You can download a report for any algorithm using the current process input, even if another algorithm is selected on screen. Each PDF contains:

- project title and the selected algorithm,
- the input process table (PID, AT, BT, Priority),
- the Time Quantum (Round Robin),
- the Gantt chart with start and end times (idle time included),
- the final calculation table (CT, TAT, WT, RT),
- Average Waiting, Turnaround and Response Time,
- page numbers on every page.

File names: `FCFS_Report.pdf`, `SJF_Report.pdf`, `SRTF_Report.pdf`, `Priority_Report.pdf`, `RoundRobin_Report.pdf`.

**Download Comparison Report** is available in the simulator report bar and in the Compare section after you press Compare All Algorithms. It saves `CPU_Scheduling_Comparison.pdf` with the input data, the comparison table (best values highlighted, ties shown), bar graphs for the three averages, the automatic conclusion, and the Gantt chart and calculation table of all five algorithms.

The report uses the processes and time quantum currently entered in the simulator. The PDF libraries need an internet connection to load.

## Meet Our Team

The last section shows four photographs and four names, with no upload or edit controls. They are written permanently in the project, so every visitor sees the same team after every refresh.

The four team names and image paths are permanently defined in `team.js`:

```js
const TEAM = [
  { name: "Khushi Hedau", photo: "images/khushi-hedau.png" },
  { name: "Akshada Andhale", photo: "images/akshada-andhale.png" },
  { name: "Ananya Agrawal", photo: "images/ananya-agrawal.png" },
  { name: "Jayant Sengar", photo: "images/jayant-sengar.png" }
];
```

Keep the four image files in the root-level `images/` folder using the exact file names shown above. Commit and push the `images/` folder along with `team.js` so the photos also appear on Vercel.

## Deploying changes (Git and Vercel)

```bash
git status                      # see changed files
# test locally: open index.html with VS Code Live Server
git add -A
git commit -m "Update report feature and team section"
git push origin main            # use your branch name if it is not main
```

`git add -A` also records deleted files. Vercel is connected to the GitHub repository, so each successful push starts a new deployment. Check the Deployments tab on vercel.com, then open the site and refresh with Ctrl+Shift+R. Image file names on Vercel are case-sensitive, so `member1.jpg` and `Member1.jpg` are different files.
