# Repository working agreement

- Coding diagnostics (2026-12-08): the Coding page shows bounded planning-failure details (`failure.details`), the `planning_attempts` history, a per-repository permission summary, the plan-approval actor, prompt-provenance digests and recorded toolchain versions. All are optional fields, so older runs still render. **Generate** respects the two-attempt budget, and retry hints appear only for uncertain (network/5xx) outcomes. Render these values as text only; never display raw model output as a cause. The user explicitly requested this push. Read `review_packets/REVIEW_PACKET.md` (top section).

- Coding mandate (2026-12-05): add the governed Coding Runtime journey against the actual implemented backend contract, preserving existing pages. User requests local commits and push commands. New isolated development execution requires exact-plan approval and distinct final review; old source-only approval still never executes. Display blocked external/SumScript/native-model integrations honestly. Credentials stay server-side. Backend docs/CODING_INTEGRATION_CONTRACT.md is the proposed joint engineering contract, not a human or canonical approval.

- Latest direction (2026-12-03): strengthen both builds, test, commit and push with ordinary pushes using blackholeinfiverse114; this supersedes earlier user-owned push steps. Preserve full-body request deadlines, uncertain-response idempotency, current-session-only 401 handling and Settings' separate database readiness check. See the newest review packet for actual results and push limits.

- Post-push audit (2026-12-02): local reflogs corroborate the user's foundation pushes. Preserve both task and plan drafts when either form saves, keep the confirmed new revision, and accept server status transitions unless explicitly edited. Browser regressions cover both save orders and reopening completed work. Follow-up delivery remains local commits plus user push commands; remote CI and external acceptance are unverified.

- Current delivery (2026-12-02): implement foundation task planning and mentoring/testing UI alongside the existing workspace, test, commit on `feat/foundation-task-workspace`, and provide push commands. User owns pushing; local build and deployment guide only. Preserve existing histories and capabilities.
- Keep seven-section guidance editable and explicitly reviewed, show unknown registry facts and provider failures, and never invent onboarding approvals, Gurukul links, learning activity or human acceptance. Candidate UI is restricted; API permissions remain authoritative.

- Enhance the existing React/TypeScript/Vite workspace; preserve upstream history and capabilities. The separate reference frontend is not a replacement repository.
- Never add a co-author trailer. Use blackholeinfiverse114 for authorized commits.
- Latest delivery instruction (2026-12-01): fix the reported CI and registration failures, test, commit and push using ordinary pushes. This supersedes the earlier instruction to leave pushing to the user. Verify remote delivery before claiming success.
- Follow the user's honesty and accuracy principles: separate verified behavior from targets, assumptions and unavailable capabilities. Never fabricate telemetry, executions, approvals, tests, reviews or deployment.
- This is project memory, not a claim of global memory. The user handles onboarding and independent acceptance.
- Render generated source as inert text. Source approval must never execute, import or deploy it.
- Keep project state scoped across asynchronous operations; preserve confirmed write outcomes if a refresh fails. Retry an uncertain generation with the same request key.
- Review packets must name mocked providers and untested infrastructure. Browser checks use a disposable local database; never point them at a user's live data.
- Run unit tests and the production build. Run browser checks when changing source review behavior. Keep secrets, node_modules, dist and runtime caches out of Git.
