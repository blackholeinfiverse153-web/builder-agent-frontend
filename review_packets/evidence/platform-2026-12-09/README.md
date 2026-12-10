# Platform verification record (9 December 2026)

`verification.json` records the checks run on 9 December 2026 against the 8–9 December change set on `feat/governed-coding-runtime` (frontend parent `d84381f`, backend parent `f1cb4ba`). The paired backend keeps a byte-identical copy at `review_packets/evidence/platform-2026-12-09/verification.json` (compared on 9 December).

It is a record of local commands and their results. It is not a hosted CI run, a live-model or real-container result, human acceptance or BHIV Registry approval.

## What `verification.json` holds

| Key | Recorded result |
|---|---|
| `frontend.typecheck` | `npx tsc -p tsconfig.json --noEmit`: exit 0 |
| `frontend.unit` | `npx vitest run`: 14 files, 199 passed, 0 failed |
| `frontend.build` | `npm run build`: passed, with the existing >500 kB CodeMirror chunk warning only |
| `frontend.browser_suite` | `npm run test:browser`: passed, 56 checks, `run_at` 2026-12-09T06:30:05.773Z. Real HTTP and a fresh migrated SQLite database. The AI provider is a deterministic offline double and the coding runner an explicit offline double. `live_model_tested` and `generated_code_executed` are `false`. |
| `backend.full_suite` | `python -m pytest -q -p no:cacheprovider`: 565 passed, 15 skipped, 0 failed, 0 errors, started 10:29:04 +04:00, 195.4 s. Skips: 12 without a disposable PostgreSQL database, 2 Docker integration tests that need an authorised Linux daemon, 1 opt-in live model test. |
| `backend.ci_lint_set`, `backend.format` | Ruff on the 50 paths listed in `.github/workflows/verify.yml`: all passed. `ruff format --check`: 32 changed files already formatted. |
| `backend.developer_db_copy_migration` | A read-only copy of the developer SQLite database, made with the SQLite backup API, migrated `b715c4d20a61` → `c41d7e2a9b10` → `d5a8e3f1c2b4` (alembic exit 0). Integrity `ok` before and after; every existing table kept its row count. New tables: `agent_definitions`, `agent_versions`, `agent_events`. New `builder_tasks` columns: `project_id`, `external_ref`. |
| `backend.secret_pattern_scan` | No credential patterns in changed or new files; the one match is the existing commented placeholder in `.env.example`. |
| `not_verified` | PostgreSQL runtime (two new PostgreSQL race tests written, not run), real Docker in this run (last real-container evidence is from 8 December), live model calls, hosted CI, human UI acceptance, PARIKSHAK validation, BHIV Registry approval, SETU PMC closure, and live UniGuru, TANTRA, Niyantran, SETU and BIQOS integrations. |

The developer database itself was not modified or migrated. The backend launcher (`python scripts/start_local.py` in `upstream-backend`) backs it up and applies both migrations on its next start.

## Evidence files from that browser run

The run rewrote these files in `review_packets/evidence/` between 06:29:31 and 06:30:05 UTC. All data is synthetic fixture data. Most captures are in the light theme, because the app followed the headless browser's light system setting.

| File | Written by | What it shows |
|---|---|---|
| `browser-results.json` | `tests/browser_smoke.mjs` | The 56 check names, `result: passed` and the doubles used |
| `workspace.png`, `workspace-mobile.png`, `review_packet.sample.json` | `tests/browser_smoke.mjs` | Builder Workspace (desktop full page and 390 px) and a downloaded source-review packet from the offline provider double |
| `workspace-1280x720.png` (new) | `tests/browser_smoke.mjs` | Builder Workspace at 1280x720 with a pending proposal: no page scroll, the proposal card above its preview. The Files panel's network-failure text comes from the test's deliberate failed file refresh. |
| `task-plan-desktop.png`, `task-evidence-desktop.png`, `task-mobile.png`, `task-review-packet.sample.json`, `task-brief.sample.md` | `tests/foundation_workflow.mjs` | Task plan and evidence views at desktop and 390 px, and the two exports, which now carry `external_ref` and a *SETU PMC / Niyantran task ID* section |
| `coding-desktop.png`, `coding-mobile.png` | `tests/coding_workflow.mjs` | Coding Runtime with the passing run, full page at 1440x1050 and 390x844 |
| `platform-task-project.png` (new) | `tests/platform_workflow.mjs` | Task page with a delivery project created from the task, **Start coding** available and an empty **Coding runs** panel |
| `platform-studio-active.png` (new) | `tests/platform_workflow.mjs` | Builder Studio after a different builder approved v1 with a note and the creator activated it |
| `platform-studio-1366x768.png` (new) | `tests/platform_workflow.mjs` | Builder Studio first screen at 1366x768: one-line banner, no note field, tab bar and Overview visible |
| `platform-coding-agent-suspended.png` (new) | `tests/platform_workflow.mjs` | Coding Runtime after the pinned version was suspended: the inactive-version notice, *agent version inactive* in the stepper and **Generate implementation plan** disabled |
| `workspace-1366x768.png` (new) | `tests/platform_workflow.mjs` | Builder Workspace at 1366x768 after the first prompt, with Submit, Approve and Reject reachable |
| `theme-light.png` (new) | `tests/platform_workflow.mjs` | Projects page in the light theme after a reload over a dark system preference, with the linked task on the project card |

The curated light/dark screenshots with contrast measurements are a separate set in `../theme-2026-12-09/`, captured at 06:20 UTC by a scratch harness; its README lists what changed after that capture.

AI attribution (9 December 2026): these checks and files were produced by Claude Code agents under the user's direction. Human review is pending.
