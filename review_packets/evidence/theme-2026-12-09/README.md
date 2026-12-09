# Light/dark theme evidence (9 December 2026, refreshed after the theme fixes)

Sixteen screenshots of the built UI in the dark and light themes. They were captured on 9 December 2026 between **06:20:26 and 06:20:46 UTC** by a scratch audit harness, which is not part of this repository. They replace the captures of the same names taken at 04:47–04:48 UTC, before the light-mode contrast and shell-text fixes (review findings VISUAL F4, L1, L3, L4 and L7). The earlier figures are kept below as the "before" column.

## How they were made

- **UI:** a Vite production build, made at 06:20:04 UTC, of the uncommitted working tree on `feat/governed-coding-runtime` (HEAD `d84381f` plus local changes). The build went to a scratch folder, so this repository's `dist` was neither used nor changed.
  - Other fixes were still being made in parallel at that time, in the Coding Runtime, Task detail, Tasks, Builder Workspace and Builder Studio pages. These screenshots show the tree as it was at 06:20 UTC; those pages may differ in the final commit.
  - Checked afterwards by file times and hashes: three page files (and one unit test file) changed after this build. `src/pages/TaskDetailPage.tsx` changed at 06:21 UTC (how the PMC ID is sent on save; nothing visible). `src/pages/WorkspacePage.tsx` and `src/pages/BuilderStudioPage.tsx` changed at 06:28 UTC, including the residual contrast changes noted below. `src/pages/CodingPage.tsx` is unchanged. The repository's browser suite at 06:30 UTC ran on the later tree but measures no contrast.
- **Backend:** `upstream-backend/tests/browser_server.py`, the opt-in loopback fixture. It used a fresh, migrated SQLite database, with real HTTP and real Git inspection.
- **Explicit test doubles:**
  - The AI providers are `BrowserFixtureProvider` and `GuidanceFixtureProvider`.
  - The coding model is `tests/coding_browser_fixture.py` `generate`, which reports as `offline-browser-model-double`.
  - The container runner is `BrowserRunner(OfflineRunner)`.

  No live model was called and no real container ran. Command output such as "Offline runner fixture" and "Intentional simulated failure" is fixture text.
- **Data:** synthetic, and seeded through the real API, apart from the Workspace prompts, which were typed into the UI.
  - Four tasks. One was approved by its own creator, which the UI labels as self-approval, and is linked to the "Calculator service delivery" project.
  - Three projects.
  - Five Builder Studio agents. A second local fixture account recorded the approvals, which are not BHIV Registry approval.
  - Three coding runs.
  - One pending Builder Workspace proposal.

  The plan summary contains the literal text `<script>window.codingTextExecuted=true</script>`. This is the fixture's deliberate check that the text stays inert, and the page shows it as plain text.
- **Browser:** Chrome for Testing headless shell 151.0.7922.34, driven by puppeteer-core 25.19.0 at a device scale factor of 1.
  - The theme was chosen through `localStorage['bhiv-theme']`.
  - The harness turned off CSS transitions and paused animations at frame 0 so the captures are stable. Nothing else was injected.
- **Contrast figures:** WCAG 2.x ratios computed in the page by blending background colours (including their alpha) up the DOM tree, then checked by eye on the screenshots. Gradients and blur are not modelled, so the 1.05:1 reading for the gradient avatar in the top bar is a false positive. The 04:47 run recorded only groups below 5.0:1; this run recorded every group.

## Contrast before and after

Light mode unless stated; "before" is the 04:47 UTC capture.

| Element | Before | After, light | After, dark |
|---|---|---|---|
| Badge "Not registry approved" (Studio) | 2.66 | 5.93 | 10.39 |
| Badge "Pending Approval" (Workspace) | 2.70 | 6.00 | 10.20 |
| Studio lifecycle badges (agent list and versions) | 2.66–3.61 | 5.62–8.40 | 8.16–10.39 |
| Projects cyan tag "fastapi" | 3.03 | 5.98 | 10.74 |
| Top bar "AI: Gemini" and "Approval: Strict" | 3.44 | 7.01 | 11.71 |
| Workspace chips "AI Provider" and "Human Gate" | 3.12 | 4.45 | 8.36 |
| Studio diff "+N added" | 3.50 | 5.10 | 9.83 |
| Settings "healthy" | 3.58 | 5.20 | 10.32 |
| Settings "Enforced (True)" | 3.54 | 7.21 | 12.70 |
| Disabled primary "Submit" (Workspace) | 2.32 (dark 3.30) | 6.15 | 5.71 |
| Disabled outline "Request plan changes" (Task detail) | 2.59 (dark 3.93) | 4.47 | 4.07 |
| Sign-in placeholders | 2.45 (dark 2.66) | 7.24 | 7.87 |
| Sign-in inactive tab and footer | 4.42 (dark 3.97) | 7.05 | 7.37 |
| Sidebar "Approval Enforced" | 4.49 (dark 4.11) | 7.14 | 7.63 |
| Projects search placeholder | 4.34 (dark 3.75) | 6.92 | 6.96 |
| Projects card dates | 4.50 (dark 4.14) | 7.16 | 7.68 |

Disabled controls are exempt from WCAG 1.4.3. The outline style is deliberately dimmer than an enabled button, but it is no longer near 2.6:1.

Across the 32 screenshots present in both runs, the number of low-contrast text groups fell from 136 to 16. Disabled controls and the gradient avatar are excluded from both counts. This count covers every fix in the tree at capture time, not only the theme changes. The 16 that remain are on the Builder Workspace and in the Builder Studio diff:
- the two Workspace chips above (4.45:1 in light);
- Workspace secondary text that uses `text-surface-500`: message times, the Ctrl+Enter hint, "FastAPI Backend", "UPDATE (markdown)" and the instruction placeholder (3.75–4.38:1);
- the Studio diff line numbers (3.81–4.24:1).

After this capture, at 06:28 UTC, those items were changed in source: the two chips' green state now uses `text-emerald-300`, and the `text-surface-500` text and placeholders in the Builder Workspace and Builder Studio pages now use `text-surface-400`. Those changes have not been re-measured, so the figures above still describe the 06:20 build.

No 10 px or 11 px text remains in the app shell or on the sign-in page. Labels, inputs, tabs and footers there are 14 px. Badges, the top-bar status pills, brand subtitles and card captions stay at 12 px.

## Files

| File | What it shows | Observed |
|---|---|---|
| `login-dark-1366x768.png`, `login-light-1366x768.png` | Sign-in page, signed out | Labels, inputs, tabs and the footer are 14 px; the brand subtitle is 12 px. Placeholders are 7.2:1 in light and 7.9:1 in dark. |
| `tasks-dark-1366x768.png`, `tasks-light-1366x768.png` | Task list: draft, changes requested, pending review and approved | The cards label their badges ("Status: draft", "Plan: approved"), and an "Awaiting my review" filter is shown. The top bar is opaque, and its "AI: Gemini" and "Approval: Strict" text is 7.0:1 in light. |
| `task-detail-dark-1366x768.png`, `task-detail-light-1366x768.png` | Approved task with its **Delivery project** panel: linked project, Open in Builder Workspace, Unlink project, Start coding | The panel says the link is a record and that runs use the operator-enrolled repository with no write-back. The SETU PMC / Niyantran task ID line reads "not recorded", and a self-approval warning sits under Start coding. Renders cleanly in both themes. |
| `projects-dark-1366x768.png`, `projects-light-1366x768.png` | Projects, with the linked task and its review status on each card | The cyan framework tags are 6.0:1 in light, and the dates are 7.2:1. |
| `workspace-dark-1366x768.png`, `workspace-light-1366x768.png` | Builder Workspace after two prompts: one applied, one pending README proposal | The disabled Submit is neutral grey with a 6.2:1 label in light and 5.7:1 in dark. "Pending Approval" is 6.0:1. The message list shows 370 px of 527 px, and the pending card body shows 123 px of 138 px. The residual chips and secondary text are listed above. |
| `coding-diff-dark-1366x768.png`, `coding-diff-light-1366x768.png` | Coding Runtime: the passing, project-linked run on the **Diff** tab | The run title row sits above the tabs. The added, removed and hunk rows are tinted in both themes. The tab body shows 442 px of 659 px, and the page does not scroll sideways. |
| `coding-failed-tests-dark-1280x720.png`, `coding-failed-tests-light-1280x720.png` | Coding Runtime at 1280x720: the failed run on **Tests & terminal** | Four passed checks and the failed `python.test` entry (exit code 1, evidence origin `offline_test_double`) are visible. The failing terminal output starts below the first screen and needs scrolling inside the run panel; 374 px of the 1,145 px tab body is visible. In the rail, the selected run card is partly cut off by the runs list's own scroll. |
| `studio-dark-1366x768.png`, `studio-light-1366x768.png` | Builder Studio agent detail: v2 draft (server checks failed) and v1 active, with the agent list | The tab bar and the start of the Overview are on the first screen. The lifecycle badges and "Not registry approved" are 5.6–8.4:1 in light. |

The other captures from this run stayed outside the repository: the Plan and Tests tabs, the Studio version editor, test evidence and diff tabs, the Settings page (including the new Appearance theme selector, in both themes), the full-page task detail and the measurement JSON.
