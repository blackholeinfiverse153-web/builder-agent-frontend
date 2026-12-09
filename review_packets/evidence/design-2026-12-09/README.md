# "Hand to hand (route first)" design evidence (9 December 2026)

Sixteen screenshots of the built UI in the light and dark themes, and `design-checks.json`, the measurements taken with them. A scratch visual-tour harness, which is not part of this repository, captured them on 9 December 2026 between **18:15:06 and 18:16:45 UTC**, from commit `65c7a9e`: the design commit `ace1d5a` plus its review fixes. They show the route with seven stations, the turn band, task lanes by whose turn it is, coding runs grouped by turn, and the Builder Studio version lifecycle.

The first set was taken from `ace1d5a` between 16:54:50 and 16:56:50 UTC. It was replaced because the review fixes changed visible text, for example the Tasks dot key (now with *self-approval* and *not known*) and the Coding activity line. Every measurement below comes from the retake.

## How they were made

- **UI:** this repository's `dist`, built with `npm run build` at 18:14:35 UTC from commit `65c7a9e` (1,362,212 bytes). The browser suite (`npm run test:browser`, 56 checks) passed at 18:07:17 UTC on a build of the same commit with the same size. No source file changed after the build; only this folder and the review packet did.
- **Backend:** `upstream-backend/tests/browser_server.py`, the opt-in loopback fixture, with a fresh migrated SQLite database, real HTTP and real Git inspection.
- **Explicit test doubles:**
  - the AI providers are `BrowserFixtureProvider` and `GuidanceFixtureProvider` (*offline-test-double*);
  - the coding model is `tests/coding_browser_fixture.py`, which reports as `offline-browser-model-double`;
  - the container runner is `BrowserRunner(OfflineRunner)`. Its results are marked *offline test double (stand-in)* on screen and are shown without pass or fail colours.

  No live model was called and no real container ran. "Offline runner fixture" and "Synthetic …" texts are fixture text.
- **Data:** synthetic, seeded through the real API into the disposable database.
  - Accounts: the two coding fixture accounts (`coding-owner-fixture`, `coding-reviewer-fixture`, which have no display names, so the UI shows their email names), and a mentor account registered in that database with the synthetic name *Mira Fixture*.
  - Five tasks, all created by the owner fixture:
    - *Fix arithmetic addition*: mentor-approved and linked to a delivery project, with a task-linked coding run waiting for its plan approval;
    - *Draft reporting task*: its guidance request failed (fixture outage);
    - *Add input validation to the calculator API*: waiting for the mentor's sign-off;
    - *Document the release checklist*: the mentor requested changes;
    - *Retire the old fixture data*: approved, then marked done.

    The creator's own sign-off on these tasks would be a self-approval; the UI says so in **Mentor sign-off**.
  - Two coding runs:
    - *visual:run-A* ran the fixed tests with the runner double and waits for the distinct reviewer;
    - the task-linked run waits for the owner's plan approval.
  - One Builder Studio agent with a draft version 1.
  - One Builder Workspace project with an applied and a pending proposal.
- **Browser:** HeadlessChrome 151.0.7922.34 (Chrome for Testing headless shell), driven by puppeteer-core 25.19.0 at a device scale factor of 1. The theme was chosen through `localStorage['bhiv-theme']`. Nothing was injected into the page, and transitions were not disabled.

## What was measured

The tour audited 64 views. In each theme that is 23 pages and states at 1366x768 and one at 1600x900, plus the sign-in, Tasks, Task detail and Coding pages at 390x844 and 320x568. On every view:

| Check | Result |
|---|---|
| Horizontal overflow (the document, and anything sticking out of `<main>` that no inner scroller holds) | none |
| `h1` elements | exactly one (the top-bar title; on the sign-in page, the brand) |
| Heading levels skipped | none |
| Text below WCAG AA (4.5:1, or 3:1 for large text), computed in the page by blending background colours up the DOM, disabled controls included | none, of 7,272 text elements |
| Enabled input, select and textarea edges below 3:1 against what is behind them | none |
| Route markers (rail, strip, dots, run stages, version lifecycle) whose ring, fill or glyph stays below 3:1 | none, of 688 markers |
| Disabled buttons without a reason (`aria-describedby` or a title) | none |
| Buttons or links without an accessible name | none |
| Interactive elements nested inside another | none |

Other checks:
- **Keyboard focus.** In both themes, the harness pressed Tab 10 times on the sign-in page and 28 times on Dashboard, Tasks, Task detail, Coding and Builder Studio: 296 focus stops in all. Every focused control had a 2px outline, at 3:1 or more against its background.
- **Sign-in tabs.** ArrowRight moved focus and selection to *Create Account*, and **Register Account** appeared. Home went back to *Sign in*.
- **Sticky parts of the task page** (1440x900). After a 1,400px scroll, the route column stayed 108px from the top of the window. With the plan in view, the Save plan bar sat on the window's bottom edge (its bottom at 900px).
- **Motion.** With `prefers-reduced-motion: reduce`, no animation ran on Coding, Task detail or Tasks. Without that setting, Tasks and Dashboard ran no endless animation.
- **Fonts.** *Atkinson Hyperlegible Next Variable* and *Atkinson Hyperlegible Mono Variable* loaded from the app's own `/assets/*.woff2` files. No font was requested from a CDN.
- **Coding, passing run seen by its owner:**
  - Right after opening the run, no tab content is visible at 1024x768 (the tab bar starts 82px below the first screen). At 1280x720 26px show, and at 1366x768 122px.
  - After choosing the Plan or Tests tab, 378px, 411px and 483px show at those three sizes.
  - The page itself never scrolls. At 1024x768 the five tabs wrap onto two rows.
  - This is the known limitation in `docs/CODING_WORKFLOW.md`. The redesign made the run header taller, so less shows right after opening and more shows once a tab is chosen.
- **Builder Studio first screen** (1366x768): the banner is 42px tall and the tab bar ends 579px down. The browser suite allows at most 60px and 648px.

The first tour found these problems, which the design commit `ace1d5a` fixed:
- Rows of tasks marked done showed a "your turn" dot.
- For a viewer who is not the task's editor and owns no run of it, a task's coding step read "start a coding run", with no way to know. It now reads *not known*.
- After changes were requested, the turn band jumped to sign-off instead of the plan.
- The Code Editor fell back to Courier New, because CodeMirror's base theme sets `font-family: monospace` on `.cm-scroller`.
- Disabled buttons without a stated reason: **Update assignment** and **Link selected project** on the task page, **Save details** in Studio, and **Submit** in Builder Workspace.
- The Builder Workspace proposal card skipped a heading level.

The views listed above were captured after the fixes.

What these checks do not cover: screen readers (none was used), zoom and text-spacing overrides, Windows High Contrast mode, real fonts on other operating systems, and pages in states the fixture did not create (for example a Niyantran-linked task with the local Niyantran stack running).

## Files

| File | What it shows |
|---|---|
| `tasks-light-1366x768.png`, `tasks-dark-1366x768.png` | Task Workspace list for the owner: the seven-step legend, then the *Your turn* lane with route dots and one line per task naming who acts next. |
| `task-detail-light-1366x768.png`, `task-detail-dark-1366x768.png` | *Fix arithmetic addition* for its owner. Stations 1 to 4 are stamped with who and when, the coding station carries the *Your turn* tab, and the turn band says *Check the plan and diff, then approve the exact plan and file scope* with **Open the coding run**. |
| `task-mentor-turn-light-1366x768.png` | *Add input validation…* seen by the mentor (*Mira Fixture*): *Your turn* at **3 Mentor sign-off** with **Go to sign-off**. Outside Builder (Parikshak validation and SETU closure) is a dashed, unstamped tail. |
| `task-detail-sticky-dark-1440x900.png` | The same task page scrolled 1,400px. The route column stays in view and the Save plan bar holds the bottom edge. |
| `coding-light-1366x768.png`, `coding-dark-1366x768.png` | Coding Runtime, the task-linked run seen by its owner. The run list is grouped by turn, the stepper shows the owner's initials at *Approved*, and the turn band offers **Approve this plan and file scope**, with **Cancel and revoke run** as an outline danger button at its end. |
| `dashboard-light-1366x768.png`, `dashboard-dark-1366x768.png` | *What needs you*: the tasks and coding runs whose next step is the viewer's, agent versions to approve or activate, and recent notifications. |
| `studio-light-1366x768.png`, `studio-dark-1366x768.png` | Builder Studio. The verbatim stand-in banner, then the agent header with its neutral *Not registry approved* badge. The version lifecycle shows 1 Draft (authored by You), 2 Server checks (*Your turn*), 3 Approval *by someone other than the author* and 4 Activation, with *Registry approval: outside Builder, never requested from here*. |
| `login-light-1366x768.png`, `login-dark-1366x768.png` | Sign-in: the *BHIV Builder* lockup with its purpose line, real tabs, and labelled fields with 3:1 edges. |
| `task-detail-phone-light-390x844.png` | Task detail on a phone: the seven-marker strip under the title, then the turn band. |
| `tasks-phone-dark-320x568.png` | Task Workspace at 320px. Nothing overflows; the filter buttons get their own rows and the legend is hidden. |

The other 48 views (every remaining page in both themes, the full-page captures and the per-view JSON) stayed outside the repository; `design-checks.json` summarises all 64.
