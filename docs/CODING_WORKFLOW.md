# Coding Runtime workflow

The new builder route is `/#/coding`, backed by actual `/api/v1/coding` endpoints in the paired backend branch `feat/governed-coding-runtime`. It preserves React 18, TypeScript, Vite and Tailwind. Next.js is not introduced. Candidate accounts cannot access the coding API or route.

Use the backend's `docs/CODING_RUNTIME.md` for database migration, private keys, manifest, Docker images, account grants, preflight and the reproducible demonstration. Register/provision two authorised builder accounts; there are no default credentials. Your account ID appears on the Coding Runtime page for operator configuration. Keys, host repository paths, images and commands are configured server-side. The frontend only selects actual server-advertised model/repository/reviewer profiles.

The journey is manual development assignment → authorised pinned repository inspection → structured plan/diff → explicit exact-plan approval → isolated file changes and actual fixed tests → distinct reviewer decision → evidence/feedback export. Failed, cancelled, proposed and executed work have different states. The plan view shows concise rationale, steps and risks; it does not expose hidden model reasoning. Terminal results show their evidence origin, stdout/stderr, exit, truncation/redaction and cleanup status. Native UniGuru, SumScript and external services stay blocked until real verified handoffs arrive.

Planning failures are shown with their bounded cause, not just a generic code. The alert lists the allow-listed reason (for example "Model output failed the strict plan schema"), contract fields with error types, the finish reason and token counts, or the provider HTTP status. A collapsible **Model planning attempts** list keeps every attempt's outcome, so a successful retry does not hide an earlier failure. Once both model attempts are used, **Generate** is replaced by a note pointing to a new reviewed attempt. Banner text offers "reload/retry" only when the outcome is genuinely uncertain (network loss or 5xx), and it includes the server error code. The capabilities panel shows a permission summary for each repository: your role, owner operations, writable files, fixed command count and whether external context is allowed. The evidence view adds the isolation runtime, policy digest, prompt-provenance digests, the account that approved the plan (labelled as an owner action, not independent review) and the toolchain versions recorded during execution.

For a local demonstration, run the backend's guided launcher (`upstream-backend/scripts/start_coding_demo.ps1`) from a normal PowerShell terminal. If this Vite server is already on port 5173 it is kept running. Then open http://127.0.0.1:5173/#/coding.

Uncertain intake, plan, execution and revision requests retain their original key/body in session storage, scoped to API destination, account and operation. Reload to confirm a write outcome; a replay can return an in-progress or terminal saved result. A stale approval/review returns a conflict rather than overwriting a newer decision. The UI polls a running operation and discards stale responses after switching runs/accounts. Local reviewer acceptance cannot close SETU work or satisfy PARIKSHAK validation.

Build/test:

```powershell
npm ci
npm test
npm run build
npm run test:browser
```

Browser tests require the paired backend, Python dependencies, Git and permitted Chromium. They use a disposable migrated SQLite database with real HTTP/Git/workspace writes and **explicit model/runner doubles**, not actual generated-code execution. `BHIV_BACKEND_DIR` selects another backend path; `BROWSER_EXECUTABLE` selects an installed Chromium. The harness closes its servers/browser and removes only its own temporary directory. See `review_packets/CODING_REVIEW_PACKET.md` for this revision's actual results and blockers; older screenshots are not new UI proof.

The old Builder Workspace approval continues to save source only. The separate Coding Runtime is opt-in and performs only approved non-production development work. No deploy, production action, model promotion or autonomous task closure control exists. Canonical BCAES/GC/MDU/PARIKSHAK and BHIV interface approvals are still external.
