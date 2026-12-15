# Code Trails — Project Overview & Technology Guide

> **Plain-English Analogy (4/10 Technical Level):**  
> Think of Code Trails as an automated **"health check and safety inspection"** for computer code. Just like Grammarly checks your writing for typos and clarity before you send an email, Code Trails checks computer code for bugs, accidental password leaks, syntax errors, and cyber-attack vulnerabilities before software goes live.

---

## 1. Why Does This Project Exist?

Software developers write hundreds or thousands of lines of code every day. During this process, it is easy to make simple human errors: leaving a secret database password in the code, accidentally forgetting a closing bracket, or leaving a loophole that hackers can exploit. 

Catching these problems manually takes hours of tedious review, and commercial security software is often complicated, intrusive, and expensive.

**Code Trails provides an immediate, free, and simple solution:** developers can simply paste or drag-and-drop their code into a web page and get an instant score from 0 to 100, complete with specific line numbers and easy-to-understand feedback.

---

## 2. What is Currently Built in the App?

Everything in Code Trails is organized into four focused pages, connected by a shared navigation bar:

* **Score** (`/`) — the code editor and results, described in A–D below.
* **Student Profile** (`/profile`) — weakness tags, skill breakdown, and submission history (see section 7).
* **GitHub Sync** (`/sync`) — import public commit history (see section 7).
* **Settings** (`/settings`) — the free AI connection, described in E below.

### A. Interactive Code Editor & File Drop Zone
* **Line-Numbered Editor:** A clean monospace code editor with a synchronized line counter, making it effortless to pinpoint issues.
* **Drag-and-Drop Upload:** Drag any file from your computer and drop it directly onto the web page to load it instantly.
* **File Picker:** An "Open file" button that lets you select any file directly from your folders.

### B. Manual & Automatic Language Selector
* When you upload a file (like a `.py` Python file or `.js` JavaScript file), Code Trails automatically detects the language.
* If you copy and paste raw code from somewhere else, you can use the language dropdown at the top of the editor to pick from **16+ supported languages** (JavaScript, TypeScript, Python, Java, C/C++, Go, Rust, SQL, HTML, CSS, JSON, and more).

### C. Security Findings (No Blocking)
* Dangerous-looking code — SQL injection strings, remote shell execution — is **never executed** by Code Trails; it is only analyzed.
* Instead of blocking such submissions, the app scores them normally and flags the dangerous patterns as **high-severity findings** with line numbers. This keeps the security insight while letting users (for example, security students analyzing attack samples) work without artificial barriers.

### D. Built-in Local Scoring Engine (100% Free & Offline)
Code Trails works right out of the box with zero setup, no account needed, and no internet required. The built-in local engine checks for:
* **Syntax & Bracket Balance:** Checks every opening parenthesis `(`, bracket `[`, and curly brace `{` to make sure they are properly closed, while smartly ignoring quotes and comments.
* **Hardcoded Passwords & Keys:** Flags accidentally exposed API keys, secret tokens, and passwords.
* **Code Smells & Unfinished Work:** Finds forgotten `TODO` or `FIXME` markers, empty error catches that silently hide bugs, and leftover debugging error logs.
* **Web Security Vulnerabilities:** Flags unencrypted plaintext HTTP connections, disabled SSL certificates (`verify=False`), and unsafe HTML injection.
* **Visual Scorecard:** Provides a circular score badge (0 to 100), quality rating (*Excellent*, *Good*, *Fair*, *Needs Attention*), metric summary cards, and an expandable list of findings with exact line numbers.

### E. Free AI Connection (Google Gemini & OpenRouter)
For developers who want deeper, human-like explanations, Code Trails includes an integrated AI connector built specifically for zero-cost, free AI tiers:
* **Zero Cost:** Pre-configured for Google AI Studio (free Gemini API keys) and OpenRouter (free community models). No credit card or paid subscription needed.
* **Built-in Setup Page:** A dedicated Settings page allows you to paste your free key and pick your model without leaving the app.
* **Auto Model Discovery:** Because Google updates its model names over time, Code Trails automatically queries Google to find which models are active on your key (such as Gemini 1.5 Flash) and routes to it automatically, preventing "model not found" errors.
* **Token & Speed Compression:** Automatically removes unnecessary blank lines and trailing spaces, compressing code payload so users stay comfortably within free speed and quota limits.
* **Private & Secure:** Your API key is saved exclusively in your personal browser storage (`localStorage`). It is never sent to any third-party database and can be cleared with one click.

---

## 3. Technologies Used & Why They Were Chosen

| Technology | What It Is | Why We Used It (In Simple Terms) |
| :--- | :--- | :--- |
| **Next.js 14** | Web Application Framework | Modern foundation built by Vercel that powers the website, user interface, and backend server APIs together seamlessly. |
| **React 18** | User Interface Library | Makes buttons, animations, and editor interactions feel snappy, fast, and smooth without page reloads. |
| **TypeScript** | Type-Safe Programming Language | Catches mistakes and typos while building the project, making the code reliable and bug-free. |
| **Tailwind CSS** | Modern Styling System | Powers the clean, neutral interface (zinc palette with a teal accent) and fast loading speeds with mobile responsiveness. |
| **Google Gemini API** | Generative AI Service | Provides fast, free, intelligent code analysis and explanations using Google's Flash models. |
| **OpenRouter** | AI Model Gateway | Gives users the option to connect other free open-source models (like Meta's Llama 3 or Qwen). |
| **SQLite (prototype)** | Lightweight Server Database | Stores every submission and weakness tag on the server (`.data/codetrails.db`) — the first step toward the full multi-user Postgres design. |

---

## 4. How Does It Work? (The 4-Step Journey)

1. **Step 1: Input:** You paste code or drop a file. The app reads the lines and detects the programming language.
2. **Step 2: Evaluation:** The local rule engine checks the code structure, brackets, and security patterns — dangerous patterns are flagged as findings, never blocked. If you enabled a free AI key, a compressed version is simultaneously evaluated by Gemini for deeper context.
3. **Step 3: The Scorecard:** The app computes a score from 0 to 100, assigns a badge (e.g. *Excellent* or *Needs Attention*), and displays specific findings with line numbers and recommendations.
4. **Step 4: Persistence:** The submission and its weakness tags are stored in the SQLite database and immediately appear in your profile's recurring-pattern history.

---

## 5. The Test Cases Showcase Folder

To help anyone test and demonstrate Code Trails immediately, we created a dedicated folder named [`test_cases/`](file:///Users/arun/develop/codetrail_test1/test_cases) containing 9 ready-to-use sample files in different languages:

| Sample File | Language | What Scenario It Tests | Expected Result |
| :--- | :--- | :--- | :--- |
| `01_clean_calculator.js` | JavaScript | Clean, well-written code with proper input validation | **Score 95–100 (Excellent)** · Zero errors |
| `02_python_code_smells.py` | Python | Unresolved TODOs, empty error catch, debug logging | **Score ~75–84 (Good/Fair)** · Flags code smells |
| `03_unbalanced_syntax.ts` | TypeScript | Mismatched bracket `[ ;` and missing closing braces | **Score <60** · Delimiter checker flags exact lines |
| `04_security_vulnerabilities.py` | Python | Exposed API key, plaintext HTTP URL, `verify=False` | **Score ~40–55** · Flags high-severity security flaws |
| `05_web_injection_flaws.jsx` | React / JSX | `dangerouslySetInnerHTML` and dynamic `new Function()` | Flags XSS vulnerabilities and dynamic execution |
| `06_backend_service.go` | Go | Command execution (`exec.Command`), hardcoded secret | Flags command execution & security tokens |
| `07_java_database_service.java` | Java | SQL query string concatenation and empty catch | Flags unsafe database query patterns |
| `08_blocked_sql_injection.sql` | SQL | Overt `' OR '1'='1` SQL injection attack string | **Score: low** · Scored normally, flagged as SQL-injection finding |
| `09_blocked_remote_execution.js` | JavaScript | Dangerous `curl ... \| bash` shell execution attack | **Score: low** · Scored normally, flagged as shell-execution finding |

---

## 6. Summary

Code Trails bridges the gap between complex developer tools and simple everyday usability. Whether you are a student learning to code, a seasoned developer doing a quick sanity check, or a team lead auditing security, Code Trails gives you instantaneous, private, and actionable code health scores in one click.

---

## 7. Work in Progress — Learning History Features

Code Trails now tracks a student's growth over time instead of reviewing every submission in a vacuum. This prototype stores submissions and weakness tags in a **server-side SQLite database** (`.data/codetrails.db`, created automatically) — the first step toward the full multi-user architecture.

### A0. Database Prototype (Weakness Tags)
* Three tables, matching the full-version design: `submissions` (every scored submission with score, findings, detector version), `weakness_tags` (a seeded canonical taxonomy of ~12 tags), and `submission_tags` (which tags fired in which submission, with counts and evidence).
* Every successful score — pasted code (local or AI) and GitHub-synced commits — is written to the database by the API itself; no client-side storage is involved anymore.
* `GET /api/submissions` returns the history plus aggregated weakness tags (most frequent first); `DELETE /api/submissions` clears it. The Profile, Sync, and Score pages all read from this API.

### A. Weakness Tags (Recurring Pattern Detection)
Every finding — from the local rule engine or the AI reviewer — is normalized into a canonical weakness tag (for example `SECRET_EXPOSURE`, `SQL_INJECTION`, `BRACKET_BALANCE`, `EMPTY_CATCH`, `TODO_MARKERS`). The **Weakness tags** panel aggregates these across all past submissions and shows:
* How many times each pattern was detected and when it was last seen.
* A highlighted **"In this submission"** marker when the current code repeats a known weakness.
* When an AI key is connected, the student's known weaknesses are included in the AI prompt, so the reviewer explicitly calls out repeated mistakes and returns a one-sentence **Fix** suggestion for each finding.

### B. Persistent Submission Memory
Every scored submission (pasted code and GitHub-synced commits) is saved locally with its score, findings, and tags — the last 30 submissions, deduplicated by commit SHA for GitHub imports. A **Clear history** control wipes the profile at any time.

### C. Public GitHub Repository Sync
A **Sync from GitHub** card lets a student import their real development history without any login: enter a GitHub username, pick one of their **public repositories**, and Code Trails fetches the last 5 commits, scores the code added in each commit with the local rule engine, and adds the results to the weakness history.
* No OAuth setup required — this works entirely with GitHub's public REST API.
* Limits (by design, for this WIP): public repositories only, and GitHub's unauthenticated rate limit of 60 requests/hour.

### D. Student Profile Tab
A second tab on the main page gives the longitudinal view:
* **Skill breakdown bars**: Security Hygiene, Logic & Complexity, Elegance & DRY, and Historical Consistency, computed from the tracked findings and score trend.
* **Progress notes**: simple delta messages such as "Score improved by 12 points since your first tracked submission", "RESOLVED: Empty error handlers — none in your last 3 submissions", and "REPEATED: Hardcoded secrets — found again in your latest submission."
* **Recent submissions list**: pasted and GitHub-sourced entries side by side with their scores.

### E. Upgraded Analysis Box
The score summary now shows the fields that actually matter: Errors, Security flaws, **Score change vs the previous submission**, **Top issue**, **Recurring weaknesses hit**, and a **Recommendation**. The old "Lines analyzed" and "Language" cards were removed (both are already visible in the editor header), and findings lists can be fully expanded with fix suggestions.

### F. Roadmap (Future Scope)
| Planned | Why it is not in this build yet |
| :--- | :--- |
| Real GitHub OAuth login | Needs a registered GitHub OAuth App; enables **private** repositories and per-student server-side profiles. |
| Server-side database | Multi-student history beyond one browser; needed for classroom dashboards. |
| AST-based duplicate/DRY detection | Deeper thematic tags (copy-pasted logic, recursion without base cases) beyond keyword patterns. |
| Full-repository AI review | Whole-codebase analysis is token-expensive; current WIP scores commit-by-commit diffs. |
| Weekly progress digest | Scheduled summary of resolved vs repeated weaknesses. |

