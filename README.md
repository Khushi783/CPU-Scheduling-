# CPU Scheduling Simulator

### An Interactive Learning and Comparison Platform for Operating Systems

## 1. Project Overview

The CPU Scheduling Simulator is an interactive web-based application developed to demonstrate and understand different CPU scheduling algorithms used in Operating Systems.

The main purpose of this project is to help students understand how the CPU selects processes for execution, how the ready queue works, and how scheduling algorithms affect waiting time, turnaround time, and response time.

The application provides step-by-step simulation, dynamically generated Gantt charts, process calculation tables, and performance comparisons between different scheduling algorithms.

## 2. Objectives

- To understand the working of different CPU scheduling algorithms.
- To visually demonstrate process execution using Gantt charts.
- To calculate Completion Time, Turnaround Time, Waiting Time, and Response Time.
- To understand the difference between Preemptive and Non-Preemptive scheduling.
- To compare the performance of different scheduling algorithms.
- To provide an interactive learning experience for students.

## 3. Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Structure of the application |
| CSS3 | Styling and responsive design |
| JavaScript | Scheduling algorithms and calculations |
| Chart.js | Performance comparison graphs |
| Git and GitHub | Version control and project hosting |
| VS Code | Development environment |

## 4. Scheduling Algorithms Implemented

This project implements four CPU scheduling algorithms.

### A. FCFS – First Come First Served

**Type: Non-Preemptive Scheduling**

- Processes are executed according to their arrival time.
- The process that arrives first gets the CPU first.
- Once execution starts, the process continues until completion.
- FCFS is not a priority-based scheduling algorithm.

### B. SJF – Shortest Job First

**Type: Non-Preemptive Scheduling**

- The process with the shortest burst time among the arrived processes is selected.
- Once execution starts, the process continues until completion.
- A newly arriving shorter process cannot interrupt the running process.

### C. Priority Scheduling

**Type: Non-Preemptive Priority Scheduling**

- Each process is assigned a priority number.
- The process with the highest priority is selected first.
- A smaller priority number represents a higher priority.
- Once execution starts, the process continues until completion.

### D. Round Robin

**Type: Preemptive Scheduling**

- Each process gets CPU time for a fixed time quantum.
- If a process is not completed within its time quantum, it returns to the end of the ready queue.
- Every ready process gets an opportunity to execute.
- It is commonly used in time-sharing systems.

## 5. Preemptive vs Non-Preemptive Scheduling

**Non-Preemptive Scheduling:**

Once a process gets the CPU, it continues execution until it finishes. The CPU is not taken away from the running process.

Algorithms:
- FCFS
- SJF
- Non-Preemptive Priority

**Preemptive Scheduling:**

The CPU can interrupt a running process and allocate it to another process.

Algorithm:
- Round Robin

**Note:** SJF and SRTF are different algorithms. This project implements Non-Preemptive SJF, not SRTF.

## 6. Features

- Interactive process input form.
- Add, edit, and delete processes.
- Input validation.
- Sample process dataset.
- Four CPU scheduling algorithms.
- Step-by-step simulation.
- Start, pause, resume, next step, and reset controls.
- Adjustable simulation speed.
- Live CPU status display.
- Dynamic ready queue visualization.
- Real-time Gantt chart generation.
- Process calculation table.
- Automatic calculation of CT, TAT, WT, and RT.
- Average waiting, turnaround, and response time.
- Individual algorithm simulation.
- Compare All Algorithms feature.
- Performance comparison graphs.
- Beginner-friendly learning section.
- Dark-themed responsive interface.

## 7. CPU Scheduling Formulas

The following formulas are used to calculate scheduling performance.

**Completion Time (CT)**

The time at which a process finishes execution.

**Turnaround Time (TAT)**

TAT = CT - AT

**Waiting Time (WT)**

WT = TAT - BT

**Response Time (RT)**

RT = First CPU Start Time - AT

**Average Turnaround Time**

Average TAT = Total Turnaround Time / Number of Processes

**Average Waiting Time**

Average WT = Total Waiting Time / Number of Processes

**Average Response Time**

Average RT = Total Response Time / Number of Processes

Where:

- AT = Arrival Time
- BT = Burst Time
- CT = Completion Time
- TAT = Turnaround Time
- WT = Waiting Time
- RT = Response Time

## 8. Sample Input Dataset

The following sample dataset is used to demonstrate the algorithms.

| Process | Arrival Time | Burst Time | Priority |
|---|---:|---:|---:|
| P1 | 0 | 7 | 2 |
| P2 | 2 | 4 | 1 |
| P3 | 4 | 1 | 3 |
| P4 | 5 | 4 | 2 |

Default Round Robin Time Quantum = 2.

## 9. Algorithm Comparison

The application compares the performance of all four algorithms using the same process dataset.

The comparison is based on:

- Average Waiting Time
- Average Turnaround Time
- Average Response Time

The application also highlights the algorithm with the lowest average value for each metric.

The results are calculated dynamically according to the user's input.

## 10. Scheduling Assumptions and Tie-Breaking Rules

1. Smaller priority number represents higher priority.
2. Processes with equal arrival times follow their input order.
3. FCFS selects processes based on arrival time.
4. SJF selects the shortest burst time among available processes.
5. Priority Scheduling selects the highest-priority available process.
6. SJF and Priority Scheduling are non-preemptive in this project.
7. Round Robin uses a user-defined time quantum.
8. Processes arriving during a Round Robin time slice enter the ready queue before the unfinished running process is reinserted.
9. CPU idle time is displayed when no process is available.
10. Response Time is calculated using the first CPU start time.

## 11. Project Folder Structure

```text
CPU-Scheduling-Simulator/
│
├── index.html
├── style.css
├── script.js
└── README.md
```

- **index.html:** Contains the structure of the web application.
- **style.css:** Contains the design, layout, colors, and responsive styling.
- **script.js:** Implements scheduling algorithms, simulation logic, and calculations.
- **README.md:** Contains project documentation and instructions.

## 12. How to Run the Project

Follow these steps to run the application locally.

1. Install Visual Studio Code.
2. Open the project folder in VS Code.
3. Make sure all project files are present.
4. Install the Live Server extension if it is not already installed.
5. Open `index.html`.
6. Right-click and select **Open with Live Server**.
7. The application will open in your web browser.

## 13. How to Use the Simulator

1. Open the CPU Scheduling Simulator.
2. Add processes by entering Process ID, Arrival Time, Burst Time, and Priority.
3. Select an algorithm.
4. Enter the Time Quantum when using Round Robin.
5. Start the simulation.
6. Use Next Step, Pause, and Resume to understand process execution.
7. Observe the CPU status and ready queue.
8. Watch the Gantt chart build dynamically.
9. Check the calculation table for CT, TAT, WT, and RT.
10. Select Compare All Algorithms to compare their performance.

## 14. Applications of CPU Scheduling

CPU scheduling is important in:

- Operating Systems.
- Multitasking environments.
- Time-sharing systems.
- Process management.
- Resource allocation.
- Computer system performance optimization.

## 15. Future Scope

The project can be extended with:

- Preemptive SJF (SRTF).
- Preemptive Priority Scheduling.
- Additional scheduling algorithms.
- More advanced performance analytics.
- Exporting simulation results.
- User-defined scheduling scenarios.
- Step-by-step algorithm explanations.

## 16. Conclusion

The CPU Scheduling Simulator provides an interactive way to learn and understand CPU scheduling concepts.

By visualizing process execution, ready queue operations, Gantt charts, and scheduling calculations, the project helps students understand the practical working of CPU scheduling algorithms.

It also enables students to compare different algorithms and understand how scheduling decisions affect system performance.

---

**Project Category:** Operating Systems

**Project Type:** Educational Web Application

**Developed Using:** HTML, CSS, and JavaScript
