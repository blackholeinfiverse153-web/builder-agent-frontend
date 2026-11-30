# Review packet — upstream frontend enhancement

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
