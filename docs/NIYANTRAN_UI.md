# Niyantran in the Builder UI (local test account)

Phase B contract, section B3 (9 December 2026). The backend side is `app/api/routes/niyantran.py` and `app/api/routes/status_snapshot.py` in the paired backend; the local stack is `upstream-backend/scripts/niyantran_local/` (see `docs/NIYANTRAN_LOCAL.md` there).

Everything here is **local only**:

- The browser calls only Builder's own `/api/v1/integrations/niyantran/*` routes.
- The Builder server talks to a Niyantran on a loopback address and keeps the Niyantran token encrypted; the browser never sees it.
- The integration is off unless the operator starts the Builder API with `NIYANTRAN_MODE=local_test_account`. While it is off, nothing is sent to Niyantran and the UI says so.
- Parikshak verdicts come from Niyantran. In the local stack they come from the **local Parikshak stand-in**, which the UI labels *local Parikshak stand-in — not an independent review* whenever the review text (or the server) says so. The verdict itself is worded that way too: the task panel's review line reads, for example, *Approved in Niyantran: local Parikshak stand-in PASS (score 88/100) — not an independent review*, and the import list words a listed task's latest verdict the same way when the server flags it (`latest_submission.parikshak_standin`) or the row carries a stand-in label. Without that flag the list cannot tell and shows the plain verdict.

## Settings → Connected accounts

- Shows the Niyantran mode, the Niyantran API address and whether the server reached it.
- **Link form** (email and password of a local Niyantran test account) under the warning, word for word: *Local test accounts only — your password is sent once to the local Niyantran by the Builder server and never stored*. The password field is cleared as soon as the request is sent; the password is kept nowhere in the browser.
- **Linked account**: *Name &lt;email&gt;*, Niyantran role and user ID, and how long Builder uses the link. **Unlink** removes Builder's link and stored token (Niyantran's own token is not revoked there).
- When the stored token expired or Niyantran refused it, the card says so and offers **Link Niyantran account again**.
- Candidates see *Connected accounts are available to builder accounts.*; a server without the integration shows that, and an enabled but misconfigured server names the missing setting (for example `NIYANTRAN_TOKEN_KEY`).

## Tasks → Import from Niyantran

The button appears for builder accounts only while the integration is on. The dialog:

1. Lists the linked account's own Niyantran tasks with ID, status, priority, due date, department and the latest submission. Tasks already imported link to their Builder task; tasks that cannot be imported (anything other than Pending, Approved or In Progress, as the server reports it) say why.
2. **Import** opens the form: registry module context (the same picker as a new task), an optional **Mentor** (builder accounts other than you; you become the creator), and an optional delivery project (none, one of your projects, or a new one).
3. **Import task** sends the request with an Idempotency-Key and the listed task's digest, so the server refuses a Niyantran task that changed since it was listed. Importing changes nothing in Niyantran. The page then opens the new Builder task (reference `niyantran:<Niyantran ID>`).

## Task → Niyantran panel

Shown when the task's reference starts with `niyantran:` and the server holds an import record for it (otherwise nothing is shown). It contains:

- The Niyantran ID with **Open in local Niyantran** (the local web UI, new tab), the last observed Niyantran status and progress, the observation time, and the review line.
- The Parikshak result **as reported by Niyantran**: verdict, state, score and readiness, the stored review text (collapsed), and the stand-in label when it applies. A decision by a reviewer inside Niyantran is shown as such.
- If the values could not be read live (for example the viewer has no link), the panel says it shows the last stored observation and why.
- **Refresh status** reads Niyantran again through the server.
- **Post progress note** (task creator or assignee, linked): progress 0–90 % (never 100, which would mark the task Completed), notes, achievements and blockers, then a **preview** of exactly the fields sent, then **Confirm and post**. Notes must not contain source code, secrets or email addresses (email addresses are refused before sending; the server checks again). Offered only while Niyantran shows the task as Pending, Approved or In Progress (an allow-list since Stage 1, 10 December 2026; the server checks again): Submitted for Review, Completed and Closed keep their reason (*a progress note now would lower its recorded progress*), and any other status reads *Niyantran shows this task as <status>; Builder posts progress only for Pending, Approved or In Progress tasks.*
- **Submit to Niyantran for review** — enabled only when the server reports a coding run of this task's current approved plan accepted in local review by a different reviewer (`accepted_local_review`), the link works and Niyantran's state allows it; otherwise the reasons are listed under the button. It opens a **preview** of the exact notes (`REVIEW_PACKET:` / `CODE_PACKET:` sections, no source code), the request, the link sent as `githubLink` (the Builder run link, or a GitHub link you enter and preview again) and the *Notes digest (SHA-256 of the JSON-encoded notes, as the server compares it)*; a plain SHA-256 of the notes text shown gives a different value. **Confirm and submit** sends it with that digest, so the server refuses notes that changed since the preview.
- **Both preview dialogs** take focus themselves, not **Confirm**: their title and description are read first, they open at their top (also at 390 px), a quick second Enter after the one that opened the preview sends nothing, and a held (auto-repeating) Enter never confirms; Tab reaches **Confirm**. While a dialog is open the page behind it is inert (no focus, clicks or screen-reader reading reach it), a press on the dark backdrop keeps focus in the dialog, and Escape closes it unless a request is in flight, also when focus has left the dialog. Closing returns focus to the element that opened it, or to **Submit to Niyantran for review** (which is disabled while the preview loads) or **Post progress note** (after a successful note the form is gone); when that button is disabled too, for example while the panel checks the review result, focus goes to the panel heading.
- **Progress notes (Stage 1).** An unknown outcome is never called "not posted": any answer whose body says `outcome_unknown: true` (for example a Niyantran 5xx, `niyantran_error`), a lost answer and `request_in_progress` read *Progress note not confirmed: outcome unknown — it may have been stored; check Niyantran before re-sending.*, followed by the server's reason. 409 `progress_already_recorded` (a re-send Niyantran already had; nothing new was sent) reads *Niyantran already has this note…* and refreshes the view, like a success. When the server answers `request_in_progress` and the last send under that key is more than two minutes old (so the attempt it holds can no longer be in flight), the next send of the same note uses a new key: the server then reads your own Niyantran progress entries and adopts the earlier note or sends it.
- When a submission fails, the message says what a retry does with its request key. After a lost answer (no response, or a gateway error) or when Builder sent the request but could not record Niyantran's answer (`niyantran_outcome_unrecorded`), the outcome is uncertain and a retry reuses the same key, so the server answers it from its record instead of sending it twice. When the server still holds the same request without an outcome (`request_in_progress`), the outcome is not known yet; refresh the status, and a retry again reuses the key. When Niyantran did not confirm the write (`niyantran_unreachable`), Niyantran may have received it; Builder recorded the attempt and will not resend it, but a retry from the panel is a **new** request: refresh the status and check Niyantran first. A refusal, or a failure before anything was sent (for example `storage_unavailable`: "nothing was sent"), shows only the server's reason.
- After a confirmed submission the panel checks the status **every 3 s for up to 2 minutes** (one check at a time; **Stop checking** ends it). It stops at the final result (approved, rejected, or Parikshak unavailable and queued for manual review), at a definite error, or after 2 minutes, when it asks you to refresh later. Only a live read made after the submission counts, and after a resubmission only one that already shows the resubmission: an earlier Approved or Rejected is not taken as the result. When the server can only return its stored observation (`live: false`), that check is retried with its reason shown; when the reason needs you to act (for example the link must be renewed or you are not the task's Niyantran assignee), the checks stop and say why.
- After a rejection the button reads **Resubmit to Niyantran** (same preview and confirmation).
- Builder never approves, reviews, closes, reassigns or deletes anything in Niyantran.

## Today: AIM lines and end-of-day notes (Stage 1, 10 December 2026)

The **Today** page (`/#/today`) adds two Niyantran writes, each sent only after its preview and your confirmation, and never automatically (details in [COMMANDS_AND_TODAY.md](COMMANDS_AND_TODAY.md)):

- **AIM lines**: **Preview and post AIM** reads your Niyantran aim for the day (`POST /integrations/niyantran/aim/preview`) and **Confirm and post to Niyantran** appends Builder's lines (`POST /integrations/niyantran/aim/confirm`, with a request key); the server re-reads the aim first and refuses if it changed since the preview. Builder never overwrites your text; *Anyone signed in to Niyantran can read this.*
- **End-of-day notes**: one card per task worked today, in Niyantran's labels (**Today's Progress Notes**, **Key Achievements**, **Blockers or Challenges**), posted through the same progress route as the panel, with the same 90% cap, allow-list, preview and request-key rules. The panel's own form keeps its labels.
- Copy buttons, **Open Niyantran Progress** (`<web>/progress?taskId=<id>`) and the optional, fragile **fill helper** bookmarklet (pinned to Niyantran `ae0ed40`) let you finish on Niyantran's own Progress page instead; there you choose the percentage and press Submit yourself.
- **Start today** and **Stop for today** never start or end the Niyantran attendance day; Builder only links to Niyantran's own dashboard (`<web>/dashboard`), where Start Day and End Day live. No attendance, salary, aim-sync or device route is called.

## Status snapshot (proposed BIQOS contract)

The task header has **Status snapshot (proposed BIQOS contract)**: it downloads `GET /api/v1/status/snapshot?task_id=…` (`builder-status-snapshot/0.1-proposed`) byte for byte. It is read-only and sent nowhere.

## People shown by name

Evidence and mentoring records and Builder Studio (overview, versions, version actions and events) show accounts as *Name &lt;email&gt;* when the account directory knows them (one bounded `/users/lookup` per new set of IDs), and keep the short account ID otherwise.

## Tests

- Unit tests (mocked fetch): `src/niyantran.test.tsx` (service contract, gates, preview and confirm, polling stop conditions, import mapping, panel and Settings views), `src/niyantranReview.test.tsx` (final-review regressions: request-key advice after a failed write, polling only on live and newer observations, stand-in wording, dialog focus and inert helpers, the digest label) and `src/accountNames.test.tsx`; `tests/niyantran_checks.test.mjs` runs the shared browser checks against a scripted page to show they fail when the UI regresses. The Today writes are covered by `src/daily.test.tsx` and `src/fillHelper.test.ts` (see COMMANDS_AND_TODAY.md). Run with `npm test`.
- **Today in a real browser against the FakeNiyantran double**: `npm run test:browser:daily` (not run on 10 December 2026: it needs the backend's Stage 1 daily routes and `BHIV_BROWSER_FAKE_NIYANTRAN`).
- **Opt-in browser check** `tests/niyantran_workflow.mjs`. It is not part of `npm run test:browser` and does nothing unless `BHIV_LOCAL_NIYANTRAN=1`. It refuses non-loopback URLs. When it links the account it checks that the password field is already empty while the link request is in flight (the form is still shown then). With `BHIV_NIYANTRAN_POST_PROGRESS=1` it first checks that a quick double Enter in the progress form only opens the preview, with focus on the dialog, and sends nothing; then it posts one note. Both checks are in `tests/niyantran_checks.mjs`. Against a running local stack (PowerShell):

```powershell
# 1. Local Niyantran + Parikshak stand-in, seeded (backend repository)
powershell -ExecutionPolicy Bypass -File ..\upstream-backend\scripts\niyantran_local\start_local_niyantran.ps1
# 2. A Builder API on 127.0.0.1:8000 started with NIYANTRAN_MODE=local_test_account,
#    NIYANTRAN_BASE_URL=http://127.0.0.1:5050, NIYANTRAN_WEB_URL=http://127.0.0.1:5174 and a
#    NIYANTRAN_TOKEN_KEY (process environment, not .env), and this UI on 127.0.0.1:5173.
# 3. Run the check
$env:BHIV_LOCAL_NIYANTRAN = '1'
$env:BHIV_BUILDER_EMAIL = '<Builder demo developer email>'
$env:BHIV_BUILDER_PASSWORD = '<its password>'
# Optional: $env:BHIV_NIYANTRAN_POST_PROGRESS = '1'; $env:BHIV_NIYANTRAN_SUBMIT_TASK = '<Builder task id with an accepted run>'
node tests/niyantran_workflow.mjs
```

The Niyantran developer's credentials are read from `NIYANTRAN_DEV_EMAIL`/`NIYANTRAN_DEV_PASSWORD`, else from the stack's gitignored `.local/credentials.json`. Results and screenshots go to `BHIV_EVIDENCE_DIR` (default `.cache/niyantran-<time>`, gitignored). Without a running stack the check cannot pass.

What has been run (9 December 2026): the check with its default options (link, import, panel, refresh, snapshot; no Niyantran writes) passed against the local stack and a Builder browser-fixture API on a disposable SQLite database. The `BHIV_NIYANTRAN_POST_PROGRESS` and `BHIV_NIYANTRAN_SUBMIT_TASK` options were **not** run against the local stack, so the seeded Niyantran tasks stayed unchanged; the confirmed submission path, the polling against a live stand-in verdict and **Resubmit** are covered by unit tests with mocked responses only.

After the final-review fixes (later on 9 December 2026) the check was **not** re-run against the local stack (it was left untouched for the demo recording). It was run with `BHIV_NIYANTRAN_POST_PROGRESS=1` against a Builder browser-fixture API on a disposable SQLite database whose Niyantran calls were answered in-process by the backend's synthetic `FakeNiyantran` test double (no network): it passed, including the password and double-Enter checks and one posted progress note. The same script failed on the build from before the fixes at the double-Enter check (one progress note was posted).
