# Pull Maxxing implementation plan

This plan records the v1 implementation. The current rep bands and progression rules are in the product requirements. [Current program](PRD.md#program-and-progression)

For the next release, use the [v1.1 execution plan](V1_1_PLAN.md) and its [watercolor creative direction](V1_1_CREATIVE_DIRECTION.md).

Build the mobile-first pull-up coach specified in the [PRD](PRD.md). Use the [creative direction](CREATIVE_DIRECTION.md) and both screen boards as the UI references. The production target is [GitHub Pages](https://satriowinarendro.github.io/pull-maxxing/).

## v1.4 release · Complete

Released 10 December 2026. Source commit `5c0dd14d8c94df630d301f4d18c6b58fc1de95e3` is on `main` via [merged PR #1](https://github.com/satriowinarendro/pull-maxxing/pull/1). GitHub Pages published artifact commit `454c8204d07496a511859fae01421a66e5b29f0b`; the [Pages build record](https://api.github.com/repos/satriowinarendro/pull-maxxing/pages/builds/1433717609) reports `built`. [Live app](https://satriowinarendro.github.io/pull-maxxing/)

Release evidence: Node 24.22.3; `npm ci`, typecheck, lint, 115 unit tests, 14 integration tests, and the production build passed. The live smoke flow confirmed max 7 → six sets of 2 → About right → refresh with saved progress restored → Learn → Progress. The public page and its JavaScript and CSS assets returned HTTP 200 and matched the tested build.

Additional manual device checks, including narrow-width and enlarged-text review, were deferred at the owner's direction. The release is recorded complete based on the available verification and publication evidence; those checks are not recorded as run.

## v1.5 release · Complete

Released 10 December 2026. Source merge commit `7ada20d732258464862d28260727837fd113e74a` is on `main` via [merged PR #2](https://github.com/satriowinarendro/pull-maxxing/pull/2); its tree matches the reviewed candidate commit `a4f75bbd43fde001704dbb418cb4f4887abbd641`. GitHub Pages published artifact commit `8ade68094674b63aac20d97d542a56eb215e050a`. The [Pages build record](https://api.github.com/repos/satriowinarendro/pull-maxxing/pages/builds/1451280268) reports `built`; the [Pages deployment run](https://github.com/satriowinarendro/pull-maxxing/actions/runs/48554153588) succeeded. [Live app](https://satriowinarendro.github.io/pull-maxxing/)

Release evidence: Node 24.22.3; typecheck, lint, 119 unit tests, 16 integration tests, production build, and `git diff --check` passed. The live page serves the reviewed hashed JS and CSS. An isolated Chromium smoke at 390 × 844 verified max 7 → six strict doubles → About right → refresh with the saved check-in and tested max restored → Learn → Progress. The progress history showed the saved outcome; the guide image, bundled font, JS and CSS loaded on the public `/pull-maxxing/` base path, and no browser exceptions occurred. The primary separately verified the max 0 negatives/rows switch-back/save flow, both yellow max 4 work panels in order, and max 10 Day B selection against the live build. Local preview layout checks at 320, 390 and 430 px and at 320 px with enlarged text found no horizontal overflow.

## v1.6 release · Complete

Released 10 December 2026. Source merge commit `33f1a2ea2174458535a0a5fd9f46812c0dfd025d` is on `main` via [merged PR #3](https://github.com/satriowinarendro/pull-maxxing/pull/3); its tree matches the reviewed candidate commit `616a1003df6f257ffc6063719e19b4ed0607d637`. GitHub Pages published artifact commit `8dd7cb01d05db28fa75df48188c2547e13b60e32`. The [Pages build record](https://api.github.com/repos/satriowinarendro/pull-maxxing/pages/builds/1451781678) reports `built`; the [Pages deployment run](https://github.com/satriowinarendro/pull-maxxing/actions/runs/48592152419) succeeded. [Live app](https://satriowinarendro.github.io/pull-maxxing/)

Release evidence: Node 24.22.3; typecheck, lint, 119 unit tests, 19 integration tests, production build, and `git diff --check` passed. Isolated Chromium checks at 320, 390, and 430 px, including 24 px root text at 320 px, found no horizontal overflow and confirmed the footer and keyboard focus remain usable. The live smoke verified the max 0 Negatives → Rows switch, rest cue, and saved early check-in prescription; max 4 early check-in Back to Strict, Assisted progression, and saved prescription; and Day A/B rest ranges and day-switch reset. The live JS, CSS, bundled fonts, and guide image returned HTTP 200, the served JS and CSS match the reviewed build, and there were no browser exceptions. Candidate screenshots are in [the v1.6 evidence folder](creative/workout-wizard/evidence/).

## v1.0.0 release · Complete

Released 30 November 2026. The `v1.0.0` tag identifies source commit `1be7664`. GitHub Pages published artifact commit `f0f5b6f` from `gh-pages` after a local `npm run deploy`. [Source tag](https://github.com/satriowinarendro/pull-maxxing/tree/v1.0.0) · [Pages deployment](https://github.com/satriowinarendro/pull-maxxing/actions/runs/46422304924) · [Live app](https://satriowinarendro.github.io/pull-maxxing/)

Release checks passed from a clean install, including typecheck, lint, 62 unit tests, the production build, and 18 Chromium and WebKit browser tests. The published HTML and assets match the tested build. In signed-out phone emulation at 390 × 844 in both engines, the max-7 workout showed the milestone, sets, and rest duration on the first screen. The form diagram and rest timer loaded, and the check-in survived a refresh.

GitHub reported an account billing lock on the custom CI job. The release used local verification and GitHub’s successful branch publishing job. [Custom CI run](https://github.com/satriowinarendro/pull-maxxing/actions/runs/46422277813)

## Starting point

On 30 November 2026, implementation resumed from the public `main` commit `37360c7`. That tree contains the PRD, creative direction, this plan, and both screen boards. The earlier local-only application draft and its handoff archive are unavailable in the current workspace. Build from the checked-in specifications. If the draft is recovered, inspect it separately before integrating any useful work.

## Ownership and handoff

The primary agent reads the source material, decides the product behavior and interfaces below, and saves this plan before implementation. Then it spawns **one `gpt-6-luna` subagent at `max` reasoning effort** in the shared checkout. Luna owns the application from scaffold through behavior, UI, tests, and the Pages workflow. The primary agent owns the plan, any approved clarification, the integration review, final verification, and the release decision.

| Order | Luna delivers | Evidence |
|---|---|---|
| 1 | Vite scaffold, training model, reducer, and storage adapter | Lockfile, typecheck, and passing behavior tests for plan generation, progression, and persistence |
| 2 | Baseline, workout, exercise guides, rest timer, feedback, and progress screens | A complete local training flow and Chromium mobile journeys for maxes 0, 7, and 10 |
| 3 | Regression fixes, mobile layout checks, and Pages CI | Clean build at the repository subpath, cross-browser results, and a list of any incomplete checks |

The launch prompt gives Luna the absolute checkout path, this plan, file ownership, and the required commands. Luna keeps implementing across milestones and reports its changed files, test commands and outcomes, and any remaining product ambiguity. If a decision affects saved data, training rules, or UI behavior, ask the primary agent with the concrete failing case and continue independent work. The primary agent reviews the diff and can return defects to Luna for a fix in the same assignment.

Apply [Vercel React guidance](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices) to saved-state loading and local timer updates, [composition guidance](https://github.com/vercel-labs/agent-skills/tree/main/skills/composition-patterns) to exercise and guide components, and [Web Interface Guidelines](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines) to the phone review. Use [Matt Pocock's TDD workflow](https://github.com/mattpocock/skills/tree/main/skills/engineering/tdd) for the public interfaces identified below. These published guides can be read directly when a fresh environment lacks the previously installed skills. GitHub is the tracker and `docs/` holds the product references.

## Architecture and contracts

Use React 19, strict TypeScript, Vite, npm with a committed lockfile, ESLint with TypeScript and React Hooks rules, Vitest, and Playwright. Develop on Node 24. Set Vite's base to `/pull-maxxing/` and bundle authored assets with Vite. Use plain CSS with shared colors, spacing, and focus styles. Browser navigation uses three hash links for Training, Progress, and Form guide. Serve a single document from GitHub Pages.

| Boundary | Contract |
|---|---|
| `src/training/model.ts` | Shared exercise, assistance method, day, feedback, prescription, offer, and saved progress data. A prescription holds a day and its ordered exercises. Each exercise holds a stable movement key and an array of integer rep targets. |
| `src/training/program.ts` | Parse the max, choose the milestone and initial plan, generate one harder or easier prescription, and derive lighter-week sets. Pure TypeScript with no React, browser globals, or clock reads. |
| `src/training/progress.ts` | Initialize progress, derive the current workout and retest status, and apply explicit training actions. Inputs include the current epoch time and the caller-supplied workout ID where applicable. Return the previous state for a stale or invalid action. |
| `src/storage.ts` and `src/useProgress.ts` | Store and validate a versioned snapshot. The React hook owns the app's one saved-state instance, action dispatch, and storage health. Use a single read-modify-write path. |
| `src/App.tsx` and `src/components/` | App owns navigation and renders baseline, workout, progress, or guide. Components receive plain data and callbacks. Compose one exercise card from its prescription, cue, expandable guide, and timer. Keep disclosure, unsaved field input, and countdown display in the components that use them. |
| `src/exerciseContent.ts` and `src/assets/` | Keep setup instructions, cues, text alternatives, and paired drawings keyed by movement and assistance method. Training rules use movement keys and stay reusable independently of display copy. |

Use `solo` for maxes 0–9, `A` and `B` for 10–24, and an empty plan for 25+. An exercise ID identifies strict pull-ups, assisted pull-ups, or inverted rows. Optional strict singles at a max of 2 appear in a guidance line before the first assisted exercise and stay out of required work sets and history. Derive milestone labels, displayed totals, and effective lighter-week sets from the current data. Store exact prescribed sets with each history entry so later changes cannot rewrite history.

## Training rules

Accept trimmed digits representing a safe whole number 0 or above. Keep the field editable and surface invalid submissions beside it. Offer 0 in the untested help text. Follow the PRD table for milestones, initial exercises, and day-specific rounding. Start assisted work at `5 / 5` and inverted rows at `6 / 6` within their stated ranges. Use `3 × 1` at a max of 3 and `3 × 2` at 4, with the PRD's smooth-rep cue. The 10, 15, and 20 examples must display `7 / 5 / 5`, `11 / 8 / 8`, and `14 / 10 / 10` on Day A, and five equal sets of 3, 5, and 6 on Day B.

- **Comfortable.** Count consecutive comfortable completions for the logged day and its current prescription. Two generate one pending offer for that day and reset its streak. For an assisted prescription, increase the first set below 8 by one. At `8 / 8`, offer slightly less assistance and a return to `5 / 5`. Save the assistance instruction when accepted and keep it visible after refresh until dismissed or replaced. Keep strict work for maxes 3–4 and inverted rows steady during assisted progression.
- **Strict progression.** At maxes 5–6, restore any singles to doubles one at a time, build to six sets of two, then raise the first remaining double by one until all are triples. At maxes 7–9, restore any sets below three one rep at a time, restore any missing sets of three, and then raise the first remaining triple by one until all four sets are fours. On Day A raise only the first set while the offered target stays below the tested max. Day B keeps its easy-volume targets until a changed-max retest or an accepted easier offer. At a ceiling, the workout stays available.
- **About right.** Reset the logged day's comfortable streak and clear its pending offer. Any completed feedback apart from Too hard ends the consecutive difficult-session count.
- **Too hard.** Reset the logged day's comfortable streak and replace its pending offer. If assisted work is present, reduce its highest set by one down to five, then offer more assistance. Otherwise reduce the highest strict set by one, using the first on ties, or remove the last set if only singles remain and there is more than one set. Provide the PRD's clean-rep and pain cues. The second consecutive difficult completion across days replaces all offers with one lighter-week suggestion.
- **Lighter week.** Accepting starts a seven-day interval from that moment, with an exclusive end. Remove the last set of each exercise with multiple sets, keep at least one, and snapshot the lighter sets when logged. Clear offers and streaks on acceptance. During the week, leave underlying prescriptions available for restoration and suspend offers and streak accrual. Restore the ordinary work at expiry and show the date while the interval is active. Declining an offer preserves the current prescription. Accepting a set change, a lighter week, or assistance guidance leaves the tested max intact.
- **Retest.** Offer the prompt 28 days after the baseline or latest retest. Deferral sets the next reminder seven days from the action; testing is also available from Progress. Unchanged max preserves prescriptions, session, offers, history, and assistance, and restarts the retest clock. Changed max rebuilds the plan at Solo or Day A, clears temporary progression state, and retains history and selected assistance. At 25+, show milestone completion, prior history, and access to retesting.

## Session and storage behavior

Use one snapshot at the key `pull-maxxing:progress` with an envelope `{ version: 1, revision, progress }`. Use a runtime schema, such as Zod with inferred types, for nested data. Store max and test time, selected assistance, per-day prescriptions and streaks, difficult-session count, per-day pending offers or one global lighter-week offer, accepted assistance instructions, lighter-week end, retest deferral, active day and workouts, and dated history. Keep the timer and current screen out of the snapshot.

- Assign an ID when a workout is opened. Manual day switching changes an unlogged workout's day without submitting feedback. Require the visible workout ID and day on a check-in. Append one history entry and close that ID on successful submission. For an alternating plan, set the next active day immediately. Show the checked-in day's dated confirmation and an explicit action to open the next workout, with the new day's label. Solo follows the same flow with a new ID. A duplicate click or refresh cannot advance or log again.
- Show each suggestion with its affected day and proposed change. Reject actions for a superseded offer. Accepting clears the affected streak and replaces only the specified prescription. A logged check-in stays visible while considering its offer.
- Re-read storage before mutation, compare the displayed revision, and subscribe to storage events so stale tabs see the current snapshot. Where available, serialize the read-modify-write with Web Locks. In browsers without Web Locks, re-read the revision before writing and handle storage events. Treat key removal as a state change. A rejected stale action reloads the current snapshot.
- Handle missing, valid, unreadable, and unavailable storage explicitly. An unknown version or invalid snapshot shows Retry and Clear saved data with a separate confirmation. On confirmation, check again under the same write guard before removing data so the action cannot erase valid progress restored in another tab. If access or writing throws, keep work available in memory with a clear session-only notice. Keep the latest in-memory result after a failed write. Advancing the timer or switching screens never mutates the training snapshot.

## Interface details

- **Baseline.** Use the dark photo and heading only before setup. Group the labelled max input, minus and plus buttons, submit action, training standard, untested option, and reactive milestone preview. Present previews separately from saved max. Use Barlow Condensed Bold Italic for short headings and system sans for instructions.
- **Training.** Put next milestone, optional day controls, exact PRD warm-up copy, and the first exercise in the initial reading order. Show equal sets as a count and mixed sets as a rep sequence. Include any assisted or row range as supporting guidance. Keep the prescription, 2–3 minute rest recommendation, illustrated cue, and expandable form together. Put the three neutral feedback choices below the final exercise. Use the saved confirmation, offer, or lighter-week status where relevant.
- **Form guide.** Offer strict, assisted, and rows. Use one selected assistance value across Training and Form guide. Foot, band, and machine each have their own setup, cue, and paired Start/Finish diagrams at a consistent scale. Anchor equipment consistently between poses. Keep text instructions available independently of the images.
- **Rest timer.** Start at two minutes. Keep one timer local to the visible workout. Store an absolute deadline and derive the remaining seconds with ceiling and a zero floor. Recompute on visibility return. Add 30 seconds to the later of the deadline or now, restart at two minutes, and dismiss to the start control. Show and announce completion once for each run. Keep countdown ticks out of live regions. Changing the workout resets its timer.
- **Progress.** Show tested max, milestone, retest controls, and newest-first history with date, day, movement, exact work sets, and feedback. Include empty and 25+ states. Use real button, label, link, and disclosure semantics. Keep touch targets at least 44 CSS pixels, visible focus, and one reading column on phones. Check rep sequences and controls at 320 CSS pixels and enlarged text.

## Verification and Pages release

1. Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run build`, and `npm run test:e2e`. Test the public program and progression interfaces, the storage adapter through its read/write contract, and user journeys through visible app controls.
2. Cover all PRD bands and their boundaries, the 7-rep increase and decline, 5–6 and 7–9 progression ceilings, assisted progress and assistance guidance, Day B reuse, lighter-week expiry, retest and deferral, version and storage failures, stale tabs, and double check-ins. Test the 0, 7, and 10 journeys, timer backgrounding and expiry, and asset loading in the built app under `/pull-maxxing/`.
3. Run Chromium and WebKit phone viewports against the production bundle. At 390 × 844, confirm 10 reps, four sets of three, and 2–3 minutes of rest are visible together for a max of 7. Review 320 CSS pixels and enlarged text, the equipment selector, correctly paired drawings, keyboard focus, and timer announcements. For exploratory checks or screenshots, use Vercel’s optional Chromium-based [agent-browser skill](https://github.com/vercel-labs/agent-browser/tree/main/skills/agent-browser) against the local production preview. Keep repeatable checks in Playwright. Record any browser or device check still pending.
4. Run the release checks locally. After they pass, run `npm run deploy` to build and push `dist/` to `gh-pages`. GitHub Pages publishes the root of that branch through its built-in Pages deployment job. [GitHub Pages publishing guidance](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-from-a-branch)
5. After release, verify the public URL signed out on a phone. Enter 7, open the form guide, start a rest timer, save feedback, and refresh. Verify the assets and restored state. Record the deployed commit, workflow run, and live URL after those checks pass.
