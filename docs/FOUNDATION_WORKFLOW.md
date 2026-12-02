# Foundation UI and user journeys

This increment covers Riddhi's frontend/workflow scope and integrates with Hemanth's backend in the paired repository. The retained React/TypeScript/Vite application adds `/tasks`, `/tasks/new` and `/tasks/:id`. Existing project/source-workspace routes remain available to builders. Candidates are routed to their assigned tasks and denied source APIs by the backend.

## Setup

Run the paired backend after its backup/migration (`python scripts/start_local.py`). In this frontend:

```powershell
npm ci
npm run dev -- --host 127.0.0.1
```

Open `http://127.0.0.1:5173/#/tasks`. Use an approved account, or development-only registration. Default API: same hostname, port 8000, `/api/v1`. `VITE_API_BASE_URL` chooses the API at build time; existing Settings can override it for local use. Never put a provider key in the frontend. The user chose local delivery; a hosted URL is not claimed.

## Builder journey

1. Create a task: title, non-sensitive scope/context, owner, optional due date and at least one maintained registry module. The registry is fetched from the API; unknown external ownership and implementation are visibly marked.
2. Open the saved task. Request guidance with an explicitly configured provider, or write a manual plan. All seven required sections are editable. There is no fabricated fallback AI output.
3. Save and review. A reviewer supplies a comment and explicitly approves or requests changes. Unsaved edits disable review/generation/record changes. Scope/assignment/plan edits invalidate approval; generated advice remains inert text.
4. Share with an existing approved assignee and builder mentor. Both email fields describe the complete desired assignment; a blank removes it. Assignment grants access to this task's full evidence history, not a global role.
5. Use Evidence & mentoring for test cases, defects, submissions, mentor comments, learning logs and AI experiments. Each field maps to the backend contract. No learning activity is prefilled as completed. Gurukul links/integration are excluded by user direction.
6. Reopen, export a readable Markdown brief or JSON review packet, inspect input/output/edit history, and archive or restore the task.

Brief and plan drafts may be edited together. Save either form first; the other draft remains visible and uses the confirmed new task revision for its later save. Review, generation, assignment, archive and evidence writes still wait for saved task/plan state. A plan save adopts a server status transition unless the user has deliberately edited the status too. Archived brief/status edits are denied by the API; restore first, then edit.

## Candidate and mentor journeys

Candidates see assigned tasks with read-only plans. They can enter and edit their own supervised records; their UI has no generation, scope-editing, source or approval controls. Server enforcement remains authoritative. A mentor can comment and review submissions/plans on assigned tasks; only creator or assigned builder can edit scope. A submission edit clears its saved review and preserves earlier versions in history.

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

Review means a recorded human action on a saved plan/submission. It is not independent acceptance, code execution, deployment or identity approval. Recorded manual test outcomes are user assertions with evidence references; they are not an automatically executed test suite.

## Verify

```powershell
npm test
npm run build
npm run test:browser
```

The browser script launches the built UI and a disposable real FastAPI/SQLite instance. Provider outputs are explicitly offline doubles. It verifies the legacy source workflow plus task creation, guidance, editing/review, conflict/error states, records, scoped candidate access, exports, archive/restore and narrow layout. `BHIV_BACKEND_DIR` overrides the backend checkout location. Set `BROWSER_EXECUTABLE` if no installed Chromium is detected. `BROWSER_NO_SANDBOX=1` was required only for the restricted local check environment and is not a deployment setting.

The paired backend documents architecture, API/schema, current research, setup, health/migration/recovery and approved-host preparation. Serve `dist/` only after a successful production build. Configure its HTTPS API URL before building for a future host. Branch protection, hosted CI and human acceptance require external verification.
