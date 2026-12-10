# Foundation UI and user journeys

This increment covers Riddhi's frontend/workflow scope and integrates with Hemanth's backend in the paired repository. The retained React/TypeScript/Vite application adds `/tasks`, `/tasks/new` and `/tasks/:id`. Existing project/source-workspace routes remain available to builders. Candidates are routed to their assigned tasks and denied source APIs by the backend. Updated 9 December 2026 for the delivery project link, **Start coding**, the mentor rule, the PMC task ID and the coding runs list, and later that day for the people pickers, the notifications bell and the email preference. Updated again that evening for the route-first task page ("Hand to hand"): see **The task page follows the route** below.

## The task page follows the route

The task page (`/tasks/:id`) shows where the task is, whose hands it is in and the one next step. Everything on it comes from records the page already loads (the task, its people, its history, the coding runs you own or review, the last observed Niyantran status). Nothing is shown as done unless a record says so.

- **Route.** Seven numbered stations: 1 Brief, 2 Plan, 3 Mentor sign-off, 4 Project, 5 Coding, 6 Review, 7 Hand-over, then *Outside Builder: Parikshak validation and SETU closure*, which Builder never stamps. From 1280px wide the route is a column beside the page; below that it is a row of seven markers under the title. A station is stamped only by a record, with who and when (for example *Priya Rao, 9 Dec*). A self-approved plan gets an amber ring, never a clean stamp. A marker with initials is waiting on that person; the register-ink blue marker means it is your turn. Station names in the column are buttons that scroll to that station's section.
- **Turn band.** Above the stations: *Your turn* (tinted) or *With Priya Rao (mentor)* (plain), one sentence with the next step, and one button that goes there (for example *Go to sign-off*, or *Open the coding run* for a run you can open). When changes were requested, the band repeats the reviewer's comment.
- **Header.** *Revision 7, saved 9 Dec 2026 at 16:32* (your locale), **Reload saved task**, the title, *Status: …* and *Plan: …*, and labelled facts: *Owner*, *Due*, and the SETU PMC / Niyantran task ID or *Not linked to a SETU or Niyantran task*.
- **1 Brief and people.** *Task brief & assignment* (the edit form and Access & mentoring) is still the first collapsible section; while it is closed, the scope and the creator, assignee and mentor are shown by name below it.
- **2 Plan.** One sheet with the seven required sections numbered 1 to 7 (titles unchanged), a line saying which are still empty, and **Save plan** in a bar at the bottom of the sheet that says whether there are unsaved plan edits and shows the save outcome. **Generate guidance** is the primary button only while no plan exists. *Guidance provenance* (provider and model, schema and template, duration) follows the sheet.
- **3 Mentor sign-off** (formerly *Human review*). The latest review as label/value facts: decision, reviewer and role (for example *Priya Rao (assigned mentor)*), plan revision, time and the reviewer's comment. It says when a later revision keeps the approval (only scope, assignment or plan changes reset it) or when the approval no longer applies. Self-approval warnings are unchanged. Reviewers see why **Approve plan** and **Request plan changes** are disabled (*Write a review comment to approve the plan or request changes.* and the other reasons). The creator is told before acting that their own approval is recorded as a self-approval. Others read who signs off (*Priya Rao (mentor) signs off this plan.*). From 1536px wide this station sits beside the plan.
- **4 Delivery project**, **5 Coding runs**, **6 Review** and **7 Hand-over** are described below. The exports (**Export brief**, **Export packet**, **Status snapshot (proposed BIQOS contract)**) moved from the header into Hand-over, unchanged; a download is not recorded on the route.
- **Records.** Tabs *Module context*, *Evidence & mentoring* (selected first) and *History & provenance*, with arrow-key navigation. History reads as sentences (*Priya Rao approved the plan.*, *You changed the scope and the status to done.*) with the review comment shown and the recorded data behind *Recorded data (JSON)*.
- The outcome of an action appears next to the control you used (brief, plan bar, sign-off, records, hand-over) instead of only at the top of the page.

The route column, the plan's Save bar and the sign-off column are `position: sticky`. The app shell's `<main>` clips sideways overflow (`overflow-x: clip`) instead of being a scroll container, so they stick to the window. In the verification tour at 1440x900, after scrolling 1,400 px the route column stayed 108 px from the top, and with the plan in view the Save plan bar sat on the bottom edge of the window. When changes were requested, the turn band's button goes to the plan (*Go to the plan*), because the next step is to edit and save it.

## Setup

Run the paired backend after its backup/migration (`python scripts/start_local.py`). In this frontend:

```powershell
npm ci
npm run dev -- --host 127.0.0.1
```

Open `http://127.0.0.1:5173/#/tasks`. Use an approved account, or development-only registration. Default API: same hostname, port 8000, `/api/v1`. `VITE_API_BASE_URL` chooses the API at build time; existing Settings can override it for local use. Never put a provider key in the frontend. The user chose local delivery; a hosted URL is not claimed.

## Builder journey

1. Create a task: title, non-sensitive scope/context, owner, optional due date, an optional **SETU PMC / Niyantran task ID** and at least one maintained registry module. The registry is fetched from the API; unknown external ownership and implementation are visibly marked.
   - The PMC ID has at most 80 characters, starts with a letter or digit, and may contain letters, digits and `. _ : / # -` (for example `PMC-2026-042`). Blank means none.
   - Builder records the ID and never creates or closes PMC tasks. Only for a task imported from a linked local Niyantran test account does it post progress notes and review submissions, each after a preview and an explicit confirmation (see `docs/NIYANTRAN_UI.md`). Changing the ID later is a brief change, so an approved plan goes back to review.
   - The ID shows in the task header (or *Not linked to a SETU or Niyantran task*), on task cards, in the task list search, and in both exports (its own section in the Markdown brief).
2. Open the saved task. Request guidance with an explicitly configured provider, or write a manual plan. All seven required sections are editable. There is no fabricated fallback AI output.
3. Save and review. The task creator or the assigned mentor supplies a comment and explicitly approves or requests changes. Unsaved edits disable review/generation/record changes. Scope/assignment/plan edits invalidate approval; generated advice remains inert text.
   - The server records `self_review` when the reviewer is the task creator or the account that saved the current plan (by a manual edit, or by requesting the guidance that produced it). For such an approval the page shows a *Self-approval: …* warning under **Mentor sign-off** and, while the plan is approved, under **Start coding**; the route marks that sign-off with an amber ring instead of a clean stamp. Any approval by the creator is flagged, including reviews recorded before the flag existed.
   - The warning is a label, not a block: **Start coding** stays available.
4. Share with an existing approved assignee and builder mentor. **Assignee** and **Mentor** are searchable pickers over the account directory; options read *Name &lt;email&gt;*. Builder accounts are listed; for the assignee, candidate accounts appear once you type 3 or more characters of a name or email (at most 10). Both pickers start with the current assignment, so changing one never clears the other; choose *Not assigned* (or the × button) to remove one. **Update assignment** is available only for a real change and still posts both emails to `POST /tasks/{id}/assign`. Assignment grants access to this task's full evidence history, not a global role.
   - The mentor must be a builder and a different account from the task creator and from the assignee. Such accounts stay listed but disabled with their reason (*you (task creator)*, *already assignee*, *not a builder*), and a conflict is shown before you save. The server still refuses other choices with 422: *Choose a mentor who is neither the task creator nor the assignee, so the plan review stays independent*.
   - Keyboard: Down and Up open the list and move through it, Enter chooses the highlighted account (or the one account whose email you typed exactly), Escape restores the current choice.
5. Use Evidence & mentoring for test cases, defects, submissions, mentor comments, learning logs and AI experiments. Each field maps to the backend contract. No learning activity is prefilled as completed. Gurukul links/integration are excluded by user direction.
6. Reopen, export a readable Markdown brief or JSON review packet, inspect input/output/edit history, and archive or restore the task.

Brief and plan drafts may be edited together. Save either form first; the other draft remains visible and uses the confirmed new task revision for its later save. Review, generation, assignment, archive and evidence writes still wait for saved task/plan state. A plan save adopts a server status transition unless the user has deliberately edited the status too. Archived brief/status edits are denied by the API; restore first, then edit.

**Tasks list.** The loaded tasks are grouped into lanes by whose turn it is: *Your turn*, *Waiting for mentor sign-off*, *Waiting on others* and *Done* (marked done, accepted in a local review or handed over), keeping the server's order inside each lane. Each row is one link: the title and due date, seven route dots, one line naming who acts next (for example *With Priya Rao (mentor): sign off the plan*), then *Status: …* (the task status) and *Plan: …* (the plan review status). A task marked done shows no turn dot. The list does not load each task's history, so when you are not the task's editor and none of your own coding runs belongs to the task, its coding step reads *not known* (runs are visible only to their owner and reviewer) instead of claiming that nobody started one. **Active**, **Archived** and, for builders, **Awaiting my review** filter the list. On phones the filter buttons get their own rows and the seven-step legend is hidden.

## Delivery project, Start coding and coding runs (9 December 2026)

The **Delivery project** panel on the task page records which Builder project the task is delivered in.

- The task's creator or its assigned builder can **Link selected project** (one of their own projects; suggestions share words with the task title and description, and no AI is used), **Create and link project** (prefilled from the task, with a starter README), **Switch to selected project**, or **Unlink project** (the project and its files are unchanged).
- Linking works at any review status, but not while the task is archived or has unsaved edits. Each change advances the task revision and is recorded in its history.
- The link is a record. Coding runs start from the approved plan and work on the operator-enrolled repository chosen at intake, not on the project's files. Accepted changes are not written back into the project yet.
- **Open in Builder Workspace** appears only for the project's owner. Other task members see the project name recorded when it was linked, or a short project ID.
- The **Projects** page lists up to three linked tasks on each project card, with their plan review status.

**Start coding** opens `/#/coding?task=<id>`. When it is unavailable, the button is disabled and lists each reason:

- *Approve the plan first (review status: …).*
- *Link or create a delivery project first.*
- *Restore the archived task first.*
- *Coding runs are started by builder accounts.* or *Only the task owner or the assigned builder can start coding.*
- *Save or reload your unsaved edits first.*

The Coding page and the server check the same rules again. Starting a linked run advances the task revision, so a task page left open elsewhere gets the usual conflict on its next save. See `docs/CODING_WORKFLOW.md`.

**Coding runs** (builder accounts) lists the runs started from this task that you own or review: `GET /coding/runs` lists only those. Each row shows the run status (a link to `/#/coding?run=<id>`), whose turn it is (*Your turn*, *With Riya Reviewer*, *Builder is working*, *Finished*), and labelled facts: the attempt number, the review decision (*accepted*, *rejected*, *revision requested* or *not yet reviewed*), the task revision whose plan it implements and the last update in your local time; plus a short run ID. **Refresh runs** reloads the list. An empty list says *No coding runs that you own or review yet. Runs owned and reviewed by other people are not listed here.* (it used to say no runs had been started, which was wrong for a mentor while runs existed). When the task's history records a run the list does not include, the page says so. If the server has no Coding Runtime configured, the panel says so instead of showing an error.

**Review** (station 6) says, from the latest run you can see, whose turn the review is or what was recorded (for example *Accepted locally. BHIV validation is still to come.*). A person other than the run's owner reviews each run on the Coding page.

**Hand-over** (station 7) holds the Niyantran panel for an imported task and the three exports. A local Parikshak stand-in result is shown in neutral ink with the *local Parikshak stand-in — not an independent review* label, never as a green or red verdict, and it never stamps the route.

## People, notifications and email (9 December 2026)

- **Task people.** The task page names the creator, assignee and mentor as *Name &lt;email&gt;*. Task responses still carry only account IDs (their snapshots go into history and exports); the names come from `GET /tasks/{id}/people`, which follows the task's own visibility. The latest plan review and the saved history name accounts the same way; builders also see earlier participants named through `GET /users/lookup`. Evidence and mentoring records name their author the same way when the account is known (a task person, or for builder accounts an account looked up from the history) and show the short account ID otherwise.
- **Bell.** The bell in the top bar is labelled *Notifications, N unread* and shows a badge. It refreshes every 30 seconds while the page is visible and whenever the window regains focus. Its list shows the newest 20 notifications with a kind icon, title and time. Opening one marks it read and goes to its page (`/tasks/<id>`, `/coding?run=<id>`, or the agent in Builder Studio). **Mark all read** clears the count. The server writes notifications for assignments, plan reviews, coding reviews and Builder Studio supervision; nobody is notified about their own action.
- **Email.** **Settings → Notifications** has *Email me about assignments and reviews*, saved to your account, and shows the server's email delivery mode: *Off*, *File (local outbox)* or *SMTP*. Builder sends the emails. The operator chooses the mode on the server (`EMAIL_MODE`; see the backend docs), and this page cannot change it. With *Off* no email is sent, and your choice applies once email is turned on.
- **Builder Studio and Coding.** An agent's **Supervisor** is chosen from builder accounts; *None (the creator activates)* leaves activation with the creator, and the request still carries `supervisor_id`. The Coding page's **Distinct reviewer account** options read *Name &lt;email&gt;* (the account ID on older servers), keep *(task mentor)*, and show an enrolled reviewer who cannot review your run as disabled with the reason.

## Candidate and mentor journeys

Candidates see assigned tasks with read-only plans. They can enter and edit their own supervised records; their UI has no generation, scope-editing, source or approval controls. Candidates see no link controls and no coding run list (the Coding runs station says that runs are visible only to their owner and reviewer), and **Start coding** is disabled for them. Server enforcement remains authoritative. A mentor can comment and review submissions/plans on assigned tasks; only creator or assigned builder can edit scope. **Awaiting my review** lists the saved plans where you are the assigned mentor and the plan is pending review. A submission edit clears its saved review and preserves earlier versions in history.

Onboarding is prepared in the backend's `docs/ONBOARDING_PREPARATION.md`. Identity/baseline/access decisions are human gates, not a UI button. Namita access is proposed for 8 December or later after approval; no personal account or completed assessment is claimed.

## Failure states and recovery

| State | UI behavior |
| --- | --- |
| Initial load / no tasks | Loading state, then useful empty state and create/assignment guidance. |
| Registry unavailable | Error with retry; task creation waits for real context. |
| Invalid input | Native field constraints and server validation text. Unknown module IDs are never invented. |
| No provider, malformed output, timeout or outage | Visible attempt/error; existing saved plan preserved. Manual seven-section editing remains available. |
| Uncertain network result | Error explains outcome uncertainty. Guidance retains the same key and original revision for retry/reload. |
| Conflict from another editor | Server 409 shown; the typed local draft remains visible. Reload saved task explicitly replaces it. |
| Confirmed write, failed refresh | Keep confirmed saved result and explain that history/revision refresh needs retry. |
| Archived task | Read/export remains available; restore is required for changes. |
| Expired service request | Reload asks the backend to recover its persisted lease; late provider output cannot overwrite a human edit. |
| Route change during async work | Detail state is keyed to task ID and guarded against late updates; task-list filters use request sequencing. |
| Coding Runtime not configured on the server | The **Coding runs** panel says no runs are listed for that reason; other task work is unaffected. |
| Task people cannot load | People show short account IDs; the assignment form stays disabled with **Retry**, so no assignment is cleared by mistake. |
| Account directory unavailable | The picker says the accounts could not load; typing again retries. |
| Notifications unavailable | The bell keeps its last known count; its list shows the error with **Retry**. |

Review means a recorded human action on a saved plan/submission. It is not independent acceptance, code execution, deployment or identity approval. Recorded manual test outcomes are user assertions with evidence references; they are not an automatically executed test suite.

## Verify

```powershell
npm test
npm run build
npm run test:browser
```

The browser script launches the built UI and a disposable real FastAPI/SQLite instance. Provider outputs are explicitly offline doubles. It verifies the legacy source workflow plus task creation, guidance, editing/review, conflict/error states, records, scoped candidate access, exports, archive/restore and narrow layout. Since 9 December it also runs `tests/platform_workflow.mjs`: a plan approved by a distinct mentor fixture account, a delivery project created from the task, **Start coding** into a linked run (the coding model and container runner are explicit doubles), Builder Studio with its kill switch, and the theme toggle. This browser suite checks only that a distinct mentor's approval shows no self-approval warning; the warning itself and the mentor refusal are covered by backend and unit tests. Actual results are in `review_packets/REVIEW_PACKET.md`. `BHIV_BACKEND_DIR` overrides the backend checkout location. Set `BROWSER_EXECUTABLE` if no installed Chromium is detected. `BROWSER_NO_SANDBOX=1` was required only for the restricted local check environment and is not a deployment setting.

The paired backend documents architecture, API/schema, current research, setup, health/migration/recovery and approved-host preparation. Serve `dist/` only after a successful production build. Configure its HTTPS API URL before building for a future host. Branch protection, hosted CI and human acceptance require external verification.
