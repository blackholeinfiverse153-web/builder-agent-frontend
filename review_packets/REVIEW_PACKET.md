# Coding Agent review packet - frontend - 8 December 2026

**Entry point and run command.**
1. From a normal PowerShell terminal, run `powershell -ExecutionPolicy Bypass -File "C:\Users\acer\Downloads\Agent Sandbox\upstream-backend\scripts\start_coding_demo.ps1"`.
2. Open http://127.0.0.1:5173/#/coding.
3. Unit tests and build: `npm test` and `npm run build`. Browser checks: `npm run test:browser`.

**Core flow files.**
- `src/pages/CodingPage.tsx`: intake, actions and review.
- `src/components/editor/CodingEvidence.tsx`: plan, diff, execution and failure evidence.
- `src/services/coding.ts`: idempotent API client, status labels and failure descriptions.

**Live flow and sample task.** Follow backend `docs/CODING_RUNTIME.md` steps 1-8: `manual-demo:add-001` as the success run and `manual-demo:fail-001` as the deliberately failing run, each with a distinct reviewer decision.

**What changed in this revision.**
- Planning failures now show their bounded cause (reason, contract fields, finish reason, tokens, HTTP status).
- Every model attempt is listed.
- **Generate** respects the two-attempt budget.
- Retry hints appear only for uncertain outcomes, and banners include the server code.
- The capabilities panel shows a per-repository permission summary (task pack A7).
- The evidence view shows the isolation runtime, policy and prompt-provenance digests, the plan-approval actor and recorded toolchain versions.
- All new fields are optional, so older runs still render.
- Not touched: the existing Builder Workspace source-only approval, routing, authentication and the other pages.

**Tests.** `npm test`: **59 passed** (3 new cases: failure explanation and attempt history; approval actor, provenance and toolchain versions; definitive vs uncertain errors). `npm run build` passed with the existing large CodeMirror chunk warning. `npm run test:browser` **passed**, including the coding workflow, which had never run before (Chromium could not launch on 5 Dec). Three pre-existing harness defects were fixed:
- the account switch now reloads the page;
- each intake waits for its own new run;
- coding fixtures live outside the Vite-watched tree.

New screenshots: `evidence/coding-desktop.png` and `evidence/coding-mobile.png` (model and runner doubles, labelled).

**Proof.** The paired backend packet records the live Gemini fix, the actual Docker success/failure runs and a live-model run through the real API into real containers. A UI-driven run with human approval and review in the browser is still the user's step. Local acceptance is not PARIKSHAK validation or SETU closure.

**Limitations and next owners.**
- Riddhi: capture browser screenshots of the success and failure runs.
- Hemanth: backend handover.
- Harsha: SumScript.
- The authorised reviewer: the human decision.

---

# Earlier delivery: governed Coding Runtime - 2026-12-05

Read [CODING_REVIEW_PACKET.md](CODING_REVIEW_PACKET.md) for the 5 December paired workflow, unit/build checks and the browser/runtime blockers at that time. Older entries below are historical and do not establish acceptance of the new coding workflow.

---

# Database readiness and HTTP resilience — 2026-12-03

Base: verified merged frontend `9136040`; paired backend base `2bd8465`. Branch: `feat/database-and-client-resilience`. Ordinary pushes are authorized. New fetches failed to GitHub:443; this packet does not claim remote delivery or hosted CI success. The stack remains React 18, TypeScript, Vite and Tailwind CSS; no Next.js migration was introduced.

`src/services/api.ts` now keeps request deadlines active while reading response bodies. A malformed 200 response is an uncertain error, preserving guidance retry identity. A late 401 only invalidates the session used by that request. `src/services/tasks.ts` uses the shared bounded/authenticated request for evidence exports. Settings checks database readiness separately from API liveness, reports upgrade/unavailable states and rechecks recovery. Existing source review and both task drafts remain intact.

| Evidence | Observed result |
| --- | --- |
| [Unit tests](evidence/resilience-2026-12-03/frontend/unit.log) | **52 passed**, including a real loopback HTTP server that sends headers and stalls the body, malformed proxy responses, cancellation, exports and a late unauthorized response. |
| [Build](evidence/resilience-2026-12-03/frontend/build.log), [commands](evidence/resilience-2026-12-03/frontend/results.json) | TypeScript and Vite production build passed. Existing deferred CodeMirror chunk warning remains. |
| [Browser workflows](evidence/resilience-2026-12-03/browser/browser-results.json) | **35 passed**, real HTTP and temporary migrated SQLite; AI providers are offline doubles. The Settings upgrade-required response is explicitly intercepted for a display check. |
| [Recovery workflows](evidence/resilience-2026-12-03/recovery/browser-results.json) | **36 passed**, including a real disposable SQLite backup/migration and registration recovery. |
| [Source fingerprints](evidence/resilience-2026-12-03/source-manifest.json) | LF-normalized source manifest, verified against the final commit when delivery was recorded. |

Backend checks: 217 passed, 9 PostgreSQL runtime checks skipped; lint passed. The optional PostgreSQL driver/configuration and CI job are implemented, but local PostgreSQL runtime and hosted CI are unverified. Shared Python dependency conflicts remain; see [environment](evidence/resilience-2026-12-03/environment.json) and [pip check](evidence/resilience-2026-12-03/pip-check.log). The paired backend's `docs/DATABASE.md` contains the database decision and operating guide. No user data, live AI configuration, hosted deployment or human acceptance was changed or claimed.

---

# Post-push audit and corrections — 2026-12-02

Base: frontend `aef3023ef1b8fa9d1247dc1756a594c7e49af057`, paired with backend `88b89c3cc97cf4debc30632a432c78c1d33c7e6d`. Local reflogs show the user's successful feature-branch pushes at 16:29 +04:00. Fresh GitHub fetch and public commit-page access failed; remote CI/review/merge remain unverified. The follow-up is committed locally for the user's ordinary push on the same branch.

Entry remains `src/main.tsx` → `src/App.tsx`. Core files: `src/pages/TaskDetailPage.tsx` saves either form while preserving the other draft; `src/services/tasks.ts` retains the existing revision contract; `tests/foundation_workflow.mjs` verifies both save orders and server status transitions through real browser/API interaction. Existing source workspace and API architecture are retained.

Actual flow: edit scope and plan together → save scope → retain plan draft → save plan, then repeat in the reverse order. A plan edit on completed work adopts the server's reopened status unless the user has deliberately changed status. Saved drafts, revisions and pending review persist. The previous build's disabled-save deadlock was reproduced before correction. Paired backend fixes enforce archive immutability and require an explicit Gemini model.

| Proof | Result |
| --- | --- |
| [Unit log](evidence/post-push-audit-2026-12-02/vitest.log), [commands](evidence/post-push-audit-2026-12-02/frontend-checks.json) | **44 tests passed** |
| [Production build](evidence/post-push-audit-2026-12-02/build.log) | TypeScript/Vite passed; existing deferred CodeMirror warning remains |
| [Browser checks](evidence/post-push-audit-2026-12-02/browser-results.json), [command/log](evidence/post-push-audit-2026-12-02/browser-checks.json) | **32 checks passed**, real HTTP and temporary migrated SQLite, explicitly offline AI |
| [Task packet](evidence/post-push-audit-2026-12-02/task-review-packet.sample.json), [brief](evidence/post-push-audit-2026-12-02/task-brief.sample.md) | Actual downloads include the edits/reviews and original model fixture output |
| [Source manifest](evidence/post-push-audit-2026-12-02/source-manifest.json) | Tested source hashes; exact final commit pair is recorded in workspace delivery metadata |

The first extended browser run omitted a required review comment after reload and failed; its [log](evidence/post-push-audit-2026-12-02/browser-fixture-correction.log) is retained. The corrected test supplies that human-action fixture explicitly; approval rules were preserved. The final run passed both original and new checks. The backend suite now has **203 passing tests** plus lint. Its shared Python environment still fails dependency consistency and fresh-install resolution, so clean install/live Gemini/hosted CI/independent acceptance remain open gates. No deployment or actual onboarding is claimed. The old 5:13 demo below describes the original commits, not a newly recorded demonstration of these fixes.

See `upstream-backend/docs/POST_PUSH_AUDIT.md`, `FOUNDATION_RESEARCH.md` and `FUTURE_DEVELOPMENT.md` in the paired checkout for both-task acceptance, current primary-source comparison and the conditional extension plan.

---

# Foundation task workspace submission — 2026-12-02

Repository: [builder-agent-frontend](https://github.com/blackholeinfiverse153-web/builder-agent-frontend). Default branch in the inspected checkout: `main`. Submission branch: `feat/foundation-task-workspace`, directly based on `be9d157d971a31b725d243d0f8b90da3725f7618`. The existing React/Vite workspace and source-review features are retained. [Source manifest](evidence/foundation-2026-12-02/source-manifest.json) identifies the tested files; final commit IDs are recorded in workspace `BUILD_STATUS.md` and `delivery/foundation-manifest.json`.

The user chose local build and deployment guide, requested both frontend/backend implementation and retained pushing. No Site or hosted URL was created. Gurukul is excluded by the user's updated direction.

## Entry point and core execution flow

Entry: `src/main.tsx` → `src/App.tsx`. Run `npm run dev -- --host 127.0.0.1` beside the prepared backend, or serve `dist/` after `npm run build`. Open `/#/tasks`.

1. `src/pages/TaskDetailPage.tsx` — saved task, plan editing, explicit human review, module context, assignment, provenance and guarded async state.
2. `src/components/tasks/TaskRecords.tsx` — typed learning/AI experiment/manual test/defect/submission/mentor forms and submission review.
3. `src/services/tasks.ts` — API contracts, task/record revisions, request-key retention and authenticated exports.

## Actual local flow and changes

Create a task in the UI → choose a real registry entry → save → request validated seven-section guidance → edit and explicitly approve → reload → change scope and observe invalidated approval → record test/defect/submission evidence → review candidate work → export JSON/Markdown → archive/restore. [Actual task packet](evidence/foundation-2026-12-02/task-review-packet.sample.json) and [readable brief](evidence/foundation-2026-12-02/task-brief.sample.md) came from real browser downloads.

Added task list/search/archive filter, creation/detail routes, complete plan editor/review UI, candidate navigation and server-aligned permission controls, registry inspection, record registers and provenance views. Task-local state is isolated across navigation and retains typed drafts on conflicts. Existing builder source review, editor and project capabilities remain. No generated content is rendered as active HTML or executed.

## Proof and failure cases

| Check | Actual result | Evidence |
| --- | --- | --- |
| Unit/contract tests | **44 passed** | [log](evidence/foundation-2026-12-02/vitest.log), [commands](evidence/foundation-2026-12-02/frontend-checks.json) |
| TypeScript/Vite build | Passed; retained deferred CodeMirror chunk warning | [log](evidence/foundation-2026-12-02/build.log) |
| Chromium / real HTTP / temporary SQLite | **30 checks passed**, explicitly offline provider doubles | [results](evidence/foundation-2026-12-02/browser-results.json), [log](evidence/foundation-2026-12-02/demo.log), [command](evidence/foundation-2026-12-02/demo-checks.json) |
| Desktop task plan | Actual saved and reviewed fixture | [screenshot](evidence/foundation-2026-12-02/task-plan-desktop.png) |
| Evidence register | Actual synthetic test/defect records | [screenshot](evidence/foundation-2026-12-02/task-evidence-desktop.png) |
| Narrow layout | 390px viewport fits without horizontal overflow | [screenshot](evidence/foundation-2026-12-02/task-mobile.png) |
| Five-to-seven-minute recording | **5:13**, 1440×1000 VP9; actual normal-speed browser automation | [file metadata/hash](evidence/foundation-2026-12-02/demo-verification.json), [chapter timings](evidence/foundation-2026-12-02/demo-recording.json); local `delivery/foundation-demo-indexed.webm` |

Failure checks include malformed AI output and provider outage without plan loss, stale task writes with draft preservation, explicit review invalidation, expired/uncertain request behavior in API/unit checks, late source/task responses after navigation, and confirmed writes surviving refresh failures. Candidate UI prevents scope/AI/source/approval actions; real API checks deny them and deny exports after assignment revocation. Test results and review clicks are **automated fixtures**, not independent human acceptance.

The recording file stays in the workspace's `delivery/` directory rather than inflating the source repository; its exact hash and reproduction option are tracked. Reproduce on a system with Chromium and FFmpeg using `node tests/browser_smoke.mjs --record-demo`, optionally setting `BHIV_DEMO_PATH`. The recorder inserts reading pauses during the real run, without changing playback speed or synthesizing UI states.

## Delivery limits

Companion backend: **198 tests** and scoped lint passed. Local Python dependencies differ from corrected clean-install constraints; that installation could not be downloaded/verified here. No live Gemini, hosted CI, PostgreSQL, shared-host deployment, independent human review or completed onboarding is claimed. Chromium required `BROWSER_NO_SANDBOX=1` for this restricted local test environment only. No generated source was executed.

GitHub fetch failed to reach port 443; remote freshness and branch protection remain unverified. No push was attempted. See [workflow/setup guide](../docs/FOUNDATION_WORKFLOW.md), contribution rules, and the companion backend's acceptance, deployment, research and onboarding documents. Use the final ordinary feature-branch push commands, then review paired PRs against main.

---

# Historical registration recovery verification — 2026-12-01

Parent commit: `3673698143f6aa05ea99e3d30672ec6c480223ca`. The existing React/Vite application and upstream history are preserved. The companion backend fixes the HTTPX constraint conflict confirmed in the user's CI screenshot, distinguishes missing migrations from transient storage failures, and adds a development SQLite backup/migration launcher.

The user confirmed that the registration screenshot came from another computer. Its database must be upgraded there; local tests do not establish that computer's recovery. The frontend README includes the launcher command and points to the backend runbook. The dashboard now labels a configured database as configured, removing an unsupported availability claim, and reports that code execution is unavailable instead of claiming enabled process isolation.

## Verification

| Check | Actual result | Evidence |
|---|---|---|
| Unit tests | 38 passed | [log](evidence/error-fixes-2026-12-01/vitest.log), [commands](evidence/error-fixes-2026-12-01/checks.json) |
| Production TypeScript/Vite build | Passed; existing deferred CodeMirror size warning remains | [build log](evidence/error-fixes-2026-12-01/build.log) |
| Chromium against real HTTP and disposable SQLite | 16 checks passed with an offline AI provider double | [results](evidence/error-fixes-2026-12-01/browser-results.json), [log](evidence/error-fixes-2026-12-01/browser.log), [command](evidence/error-fixes-2026-12-01/browser-check.json) |
| Registration before migration | Upgrade guidance, no authenticated session | [screenshot](evidence/error-fixes-2026-12-01/registration-upgrade-required.png) |
| Registration after backup/migration | Successful registration and authenticated dashboard | [screenshot](evidence/error-fixes-2026-12-01/registration-recovered.png), [preparation log](evidence/error-fixes-2026-12-01/database-preparation.log) |
| Source provenance | File hashes identify this implementation | [source manifest](evidence/error-fixes-2026-12-01/source-manifest.json) |

`npm run test:browser:recovery` starts the fixture API at the previous schema, attempts registration through Chromium, stops that API, upgrades its temporary database using the real local launcher, restarts the API and retries the form. It then exercises the established approval, source-evidence, stale-edit, project-switch, refresh-failure and mobile checks. The browser uses test-only account data and a deterministic offline provider double. Generated code is rendered as inert text and never executed.

The backend's full suite passed 156 tests, including account/project preservation and backup-failure checks. Its tests ran in the preinstalled shared Python environment; a clean installation of the corrected constraints remains unverified. No hosted CI success, push, deployment, live Gemini call, production database repair or independent human acceptance is established by this packet. The local browser used `BROWSER_NO_SANDBOX=1` inside the restricted environment; this is not a production isolation claim. The user authorized ordinary pushes on 2026-12-01.

The previous session's packet and artifacts below are historical records, not fresh results for this repair.

---

# Historical review packet — upstream frontend enhancement

Prepared 2026-11-30. Automated engineering verification is not independent human acceptance.

## Starting point / task scope

Base: user-provided clone `c8c8ced` on `main`, remote `blackholeinfiverse153-web/builder-agent-frontend`. React/TypeScript/Vite/CodeMirror, project management and the existing proposal workflow are preserved. This is an enhancement of that history; the independent local reference frontend was not substituted.

The task's bounded scaffold-and-review slice uses the existing workspace: brief → proposal → source inspection → owner decision → evidence download. The user handles onboarding, learning records, coordination and independent acceptance. `AGENTS.md` records honesty/accuracy and the instruction to commit without co-author lines and leave pushing to the user.

## Entry points and three core files

Start/build instructions: [README](../README.md). React entry: `src/main.tsx` → `src/App.tsx`.

1. [WorkspacePage.tsx](../src/pages/WorkspacePage.tsx): current/proposed source, recovered running/pending jobs, guarded asynchronous project state and explicit decisions.
2. [api.ts](../src/services/api.ts): bounded request waiting, typed API operations, persistent generation retry keys and owned evidence retrieval.
3. [aiWorkflow.ts](../src/utils/aiWorkflow.ts): proposal parsing, truthful status handling and preserving approval success if file refresh fails.

Supporting evidence component, responsive layout, hooks, route loading and tests are in the complete diff.

## Observed behavior and changes

- Owner decisions remain on the real backend; no simulated source approvals were added. Source approval never launches code.
- Read-only current/proposed panes render source as text. Generated HTML does not run in the browser.
- Review packets expose revision/fingerprint, actual source and validation limitations. Legacy proposals require regeneration before approval.
- Lost-response retries keep their request key. Running jobs reconnect by polling recorded status. Project switches cannot receive late output from the previous selection.
- A successful approval followed by a failed file refresh stays a successful decision, with a reload instruction. Stale approvals display the backend conflict instead of overwriting human edits.
- Simulated execution requests and unverified runtime-capacity claims were removed. The sandbox/preview views state which capabilities are unavailable.
- Lazy routes reduce the main entry bundle from the upstream baseline 806.03 kB to 203.82 kB (uncompressed). CodeMirror remains a deferred ~520.42 kB chunk and produces Vite's size warning. This is a bundle-size measurement, not a production latency claim.
- The mobile check exposed horizontal overflow; the layout, root width, toolbar and navigation were corrected and reverified at 390 px.

## Actual source/evidence flow

The API returns `pending_review` plus `proposed_changes_json`, `base_revision`, `proposal_sha256` and `validation_json`. The owner reviews current/proposed content. Approve/reject records a backend decision. The download button retrieves JSON from the owner-guarded `/generation-jobs/{id}/evidence` route and saves a source/evidence packet.

The [sample packet](evidence/review_packet.sample.json) is an actual browser download from the local integration run, with provider `offline-browser-test-double`. It is deliberately not represented as a live model result. The packet says code execution and deployment did not occur and independent acceptance is not recorded.

## Verification

| Check | Result | Evidence |
|---|---|---|
| Original upstream baseline | 30 tests and production build passed before edits | Recorded during initial inspection |
| Final unit tests | 38 passed | [test log](evidence/vitest.log), [commands/timestamps](evidence/checks.json) |
| TypeScript + Vite production build | Passed | [build log](evidence/build.log) |
| Chromium against actual HTTP API and freshly migrated SQLite | 15 checks passed | [results](evidence/browser-results.json), [log](evidence/browser.log), [command](evidence/browser-check.json) |
| Desktop/mobile review | Captured from the real local UI | [desktop](evidence/workspace.png), [390px mobile](evidence/workspace-mobile.png) |
| Source provenance | File hashes identify checked code | [source manifest](evidence/source-manifest.json) |

Browser checks cover account registration, proposal-before-write, evidence download, reload recovery, approval, rejection, stale human edits, provider error, project-switch races, failed file refresh after approval, inert HTML, mobile width, honest unavailable execution and no page errors. Only the provider is mocked; HTTP, persistence, migrations and UI interactions are real. The local test browser needed its sandbox disabled inside this restricted environment; that is recorded in the README and is not a production isolation test.

## Limits / delivery

No live Gemini call, production deployment, PostgreSQL test, hosted CI run, generated application test, vulnerability scan or independent human acceptance is claimed. Backend reliability/IBM research and future execution requirements are documented in the backend companion's `docs/` directory. Bearer-token storage remains the existing design and requires assessment for the production identity model.

Commit locally with blackholeinfiverse114 and no co-author line. The user will push; remote delivery remains their next step.
