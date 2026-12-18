# CPU Scheduling Simulator

An interactive learning and comparison platform for Operating Systems (B.Tech project). It replays scheduling decisions step by step so students can understand the ready queue, Gantt chart and calculation table.

## Objectives

- Teach FCFS, SJF, SRTF, Priority and Round Robin.
- Show scheduling decisions with simple explanations.
- Compare all five algorithms using the same input.
- Provide a searchable PDF Study Material Library.
- Display a four-member team section.

## Technology Stack

- HTML5, CSS3 and JavaScript
- Chart.js for comparison graphs
- PDF.js for PDF preview and text extraction
- IndexedDB for local PDF and team photo storage
- No backend or cloud database

## Project Folder Structure

```text
cpu/
├── index.html
├── style.css
├── script.js
├── storage.js
├── library.js
├── team.js
├── assets/
│   └── team/
│       ├── member1.jpg
│       ├── member2.jpg
│       ├── member3.jpg
│       └── member4.jpg
└── README.md
```

## How to Run the Project

1. Open the project folder in VS Code.
2. Open `index.html`.
3. Right-click and select Open with Live Server.
4. Enter process details or click Load Sample Data.
5. Select an algorithm.
6. Click Start or Next Step.
7. Observe the Gantt chart, ready queue and calculation table.
8. Click Compare All Algorithms to compare all five algorithms.

An internet connection is required for Chart.js and PDF.js CDN resources.

## The Five CPU Scheduling Algorithms

| Algorithm   | Type           | Selection Rule                     |
| ----------- | -------------- | ---------------------------------- |
| FCFS        | Non-Preemptive | Earliest Arrival Time              |
| SJF         | Non-Preemptive | Smallest Burst Time                |
| SRTF        | Preemptive     | Smallest Remaining Time            |
| Priority    | Non-Preemptive | Smallest Priority Number           |
| Round Robin | Preemptive     | FIFO Ready Queue with Time Quantum |

### SJF vs SRTF

SJF never interrupts a running process. SRTF is the preemptive version of SJF and can switch to a newly arrived process if it has a strictly smaller remaining burst time.

## Formulas

- Turnaround Time (TAT) = Completion Time (CT) - Arrival Time (AT)
- Waiting Time (WT) = TAT - Burst Time (BT)
- Response Time (RT) = First CPU Start Time - Arrival Time (AT)
- Average = Sum of values / Number of processes

## Scheduling Rules

1. Smaller priority number represents higher priority.
2. FCFS selects by arrival time.
3. SJF selects the shortest burst among arrived processes.
4. SRTF selects the shortest remaining time.
5. Priority scheduling is non-preemptive.
6. Round Robin uses a user-defined time quantum.
7. CPU idle time is displayed when no process is available.
8. Equal arrival times follow input order.
9. A running SRTF process is not interrupted when remaining times are equal.

## Sample Input

| PID |  AT |  BT | Priority |
| --- | --: | --: | -------: |
| P1  |   0 |   7 |        2 |
| P2  |   2 |   4 |        1 |
| P3  |   4 |   1 |        3 |
| P4  |   5 |   4 |        2 |

Default Round Robin Time Quantum = 2.

## Sample Comparison Results

| Algorithm   | Average WT | Average TAT | Average RT |
| ----------- | ---------: | ----------: | ---------: |
| FCFS        |       4.75 |        8.75 |       4.75 |
| SJF         |       4.00 |        8.00 |       4.00 |
| Priority    |       5.50 |        9.50 |       5.50 |
| SRTF        |       3.00 |        7.00 |       0.50 |
| Round Robin |       5.00 |        9.00 |       1.50 |

These values correspond to the sample input and are calculated dynamically by the application.

## Interactive Features

- Add, edit and delete processes.
- Start, pause, resume, reset and next-step controls.
- Slow, normal and fast simulation speeds.
- Live Gantt chart.
- Ready queue and CPU status.
- Process calculation table.
- Average WT, TAT and RT.
- Compare all five algorithms.
- Comparison graphs and automatic conclusion.
- Beginner-friendly learning section.

## Study Material Library

The application provides a PDF Study Material Library.

Features:

- Upload PDF notes and study materials.
- Preview PDFs using PDF.js.
- Search document titles and extracted PDF text.
- Add descriptions and notes.
- Download, open and delete documents.
- Filter documents by category.

### Storage Information

PDF documents, notes and extracted text are stored in browser IndexedDB.

- Data remains after page refresh.
- Data is local to the browser and device.
- Documents are not automatically uploaded to GitHub or cloud storage.
- Clearing browser site data may delete saved documents.
- Scanned PDFs require OCR, which is not included.

## Meet Our Team

The application includes exactly four team member cards.

Each card supports:

- Editable member name.
- Editable role.
- Photo upload and preview.
- JPG, JPEG, PNG and WebP image formats.

### Adding Public Team Photos

To display actual team photos on the deployed website:

1. Create the `assets/team/` folder.
2. Add four photos named `member1.jpg`, `member2.jpg`, `member3.jpg` and `member4.jpg`.
3. Open `team.js` and update member names, roles and photo paths.
4. Commit and push the changes to GitHub.

Photos selected through the browser upload button are stored locally in that browser. They are not automatically uploaded to GitHub or visible to other visitors.

## Applications of CPU Scheduling

- Operating Systems
- Multitasking environments
- Time-sharing systems
- Process management
- Resource allocation
- Computer system performance analysis

## Future Scope

- Preemptive Priority Scheduling
- Additional scheduling algorithms
- Export simulation results
- More advanced performance analytics
- Additional learning scenarios

## Conclusion

The CPU Scheduling Simulator provides an interactive way to understand CPU scheduling algorithms. It helps students visualize process execution, ready queue operations, Gantt charts and scheduling calculations while comparing different algorithms.

## Project Information

**Project Category:** Operating Systems

**Project Type:** Educational Web Application

**Developed Using:** HTML, CSS and JavaScript

## Deploying Changes

```bash
git status
git add .
git commit -m "Update CPU Scheduling Simulator"
git push origin main
```

Vercel automatically starts a new deployment after a successful push to the connected GitHub branch.
