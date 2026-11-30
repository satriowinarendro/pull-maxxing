# Pull Maxxing — implementation and GitHub Pages release

Create `satriowinarendro/pull-maxxing` as a **public repository from the first commit**. Build a mobile-first React and TypeScript app that turns a clean pull-up max into a workout someone can follow at the gym. Publish it at `https://satriowinarendro.github.io/pull-maxxing/`.

## Pickup checkpoint · 30 November 2026

**Implementation is paused at the user’s request.** This update covers documentation only. Start with the [approved PRD](PRD.md) and [illustrated creative direction](CREATIVE_DIRECTION.md). The latter shows the intended screen hierarchy and six interaction states. The diagrams are design references.

| Area | Observed at pause |
|---|---|
| Repository | The local checkout is `/workspace/pull-maxxing`, branch `main`. Initial commits are `90d29a5` (PRD) and `ede9b81` (implementation plan). The design/handoff commit follows those two. Only documentation and its embedded illustrations belong in this delivery. |
| Access and release | The public [GitHub repository](https://github.com/satriowinarendro/pull-maxxing) now contains the PRD, this plan, the creative direction, and both screen illustrations on `main`. The documentation upload completed after repository access was updated; latest docs commit: `b9b7827` (screen illustrations). App source remains local and excluded from these docs-only commits. GitHub Pages publication is pending. |
| Skills and tooling | The three Vercel skills were installed for the current runtime user under `~/.agents/skills`. The Matt Pocock plugin was reported installed and enabled at v1.3.2. Node 24, npm dependencies, Vite’s project base, CI definitions, and Playwright configuration exist in the local worktree. A different machine needs its own user-level skills and dependency install. |
| Local implementation draft | Uncommitted files include the React screens, baseline and progress state, workout rules, illustrated form guides, timer, storage adapter, initial tests, image/font assets, and Pages workflow. They exist in this workspace and are excluded from the documentation push. A fresh GitHub clone of the docs does not restore this draft. |
| Verification | The early lint pass covered an incomplete tree. The two-minute timer constant is present in the current source. A complete green typecheck, build, unit suite, browser suite, visual review, and live-site smoke test are outstanding. Playwright browser binaries were downloaded, but local WebKit reported missing Linux libraries. |

### First engineering session after the user resumes implementation

1. **Recover the right tree.** Use the existing checkout or restore the worktree handoff archive supplied with this checkpoint. Run `git status --short --branch` and `git log --oneline -3`. Confirm that `src/training.ts`, `src/Workout.tsx` and `package-lock.json` are present before treating it as the application checkout. Preserve untracked source.
2. **Get a reproducible build.** `Workout.tsx` currently imports a missing `src/workout.css`. Complete that stylesheet against the creative direction. Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm run test:unit`, and `npm run build`. Record the first failure and fix it before treating a stage as verified.
3. **Correct known training-rule defects.** For max 7–9, raise each triple to four once. For max 5–6, add sets of two up to six sets before changing individual doubles into triples. Keep Day B repeatable at 10+. Reset the comfortable streak and superseded offer on “About right”. Verify seven days of reduced volume with an exclusive end date, and pause increases during that period. Test that assistance-change instructions remain available after refresh.
4. **Close the workout-screen gaps.** For max 2, place the optional smooth-single guidance above the assisted exercise. Show actual prescribed sets alongside the assisted range. Remove repeated counts and the unused serialized workout signature. Group the rest duration with the current exercise, show one lighter-week offer, and verify its end date. Check the timer at 2:00, at 1:15 after 45 seconds in the background, and on expiry.
5. **Finish test and release evidence.** Add the missing browser journeys for max 0, 7, and 10 under `e2e/`. Cover stale tabs, duplicate feedback, unchanged/lower retests, storage failure, timer expiry, and asset loading under `/pull-maxxing/`. Run the production bundle in Chromium and WebKit with mobile viewports. Inspect the phone layout against the [illustrations](CREATIVE_DIRECTION.md). Deploy and run the signed-out live smoke test only after implementation is resumed and checks pass.

## 1. Delegate both straightforward coding and routine operations to Luna

**Use a subagent configured with `gpt-6-luna` at `max` reasoning effort for well-defined implementation work, test execution, and administrative tasks.** Give Luna ownership of each assigned code change through implementation, testing, and fixes within scope.

| Delegate to Luna at max effort | Primary agent owns |
|---|---|
| Implement specified components, input validation, workout tables, timer controls, storage adapters, and regression tests. | Design the phone experience, define component interfaces, and resolve ambiguous training or state behavior. |
| Configure the Vite base path and Pages workflow, run tests, fix straightforward failures, and verify the production build. | Diagnose failures that reveal a design problem, affect saved progress, or require a change to the approved behavior. |
| Install skills, create the repository, commit approved documents, monitor pipelines through completion, and run live-site checks. | Integrate changes, review the combined experience against the PRD, and accept the release. |

**The delegation test is whether the expected behavior can be stated and checked.** For example, give Luna the rest timer end to end: implement a two-minute countdown with add 30 seconds, restart, and dismiss. Verify that returning after 45 seconds in the background shows about 75 seconds remaining and that expiry never records a workout. If implementation exposes an unresolved product decision, Luna brings that specific question back to the primary agent.

Every coding assignment includes its scope, acceptance cases, and applicable skill. Luna returns the changed files, test results, and any unresolved issue. Assign separate files or components for simultaneous work so agents do not overwrite one another.

## 2. Install and use the requested skills

**Luna’s first execution task is global installation for the current Codex user.** Install the three Vercel skills and the Matt Pocock Codex plugin, then verify that a fresh Codex session discovers them. [Vercel skills CLI](https://github.com/vercel-labs/skills) · [Matt Pocock’s installation instructions](https://github.com/mattpocock/skills#installation-30-second-setup)

```bash
npx skills@latest add vercel-labs/agent-skills \
  --skill vercel-react-best-practices \
  --skill vercel-composition-patterns \
  --skill web-design-guidelines \
  --global --agent codex

codex plugin marketplace add mattpocock/skills
codex plugin add mattpocock-skills@mattpocock
```

Verify with `npx skills@latest ls --global --agent codex` and `codex plugin list`. Apply the skills during implementation as follows.

| Skill | Required use |
|---|---|
| **`vercel-react-best-practices`** | Use when implementing and reviewing the workout screen, timer, and saved-state restoration. Verify that timer ticks stay local to the timer and that the initial workout view loads efficiently. |
| **`vercel-composition-patterns`** | Use when defining and implementing exercise cards, assistance selection, and expandable form guides. Review the component interfaces against strict, assisted, and mixed-set workouts. |
| **`web-design-guidelines`** | Review the first usable phone flow and the release candidate. Check reading order, touch targets, focus, contrast, enlarged text, illustrations, and timer announcements. Fix findings and repeat the affected checks. |
| **`mattpocock/skills`** | Run repository setup when development begins, using GitHub as the tracker and `docs/` for documentation. Use **`tdd`** for training rules, progression, timers, and persistence. Use **`grill-me`** if a new product decision needs the user’s input. |

## 3. Publish the documents, then implement the app

**Documentation delivery is complete.** The public repository contains `docs/PRD.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/CREATIVE_DIRECTION.md`, and the two illustrated screen boards under `docs/creative/`. The latest docs commit is `b9b7827`. Keep the application draft out of the docs-only delivery; begin implementation only when the user resumes it.

Use React, strict TypeScript, Vite, and npm. Keep workout rules in plain TypeScript and browser persistence behind a small interface so a future mobile app can reuse them.

| Increment | Ownership and implementation | Acceptance case |
|---|---|---|
| **Training rules** | The primary agent defines the prescription interface. Luna encodes approved milestone bands, set calculations, rounding, and table-driven tests using **`tdd`**. | Inputs 0–25 and 25+ have defined outcomes. A max of 7 produces four sets of 3. The A/B examples at 10, 15, and 20 match the PRD. |
| **Phone workout view** | The primary agent designs the layout and reading order. Luna implements the max field, validation, warm-up line, set display, and rest guidance using the agreed components. **Use both Vercel React skills.** | At a max of 7, the user can find the 10-rep goal, four sets of 3, and 2–3 minutes of rest at a glance. The warm-up reminder appears above the first exercise. |
| **Exercise guides** | The primary agent reviews visual accuracy. Luna integrates the local illustrations, equipment selector, text alternatives, and expandable cues. **Apply `web-design-guidelines`.** | A user starting at 0 can choose foot, band, or machine assistance and understand setup. Each guide remains usable with images disabled. |
| **Check-ins and progression** | The primary agent defines the state transitions. Luna implements the agreed transitions, controls, and regression tests. | Two comfortable workouts at 7 offer `4/3/3/3`. Accepting updates the workout, declining preserves it, and both preserve the tested max. A double tap records one completion. |
| **Persistence and retests** | The primary agent specifies the saved-state format and recovery behavior. Luna implements the versioned `localStorage` adapter, restoration, retest prompt, and tests. | Refresh restores the workout. An unchanged retest preserves progress. A changed max selects the corresponding plan and retains history. Unavailable storage permits session-only use. |
| **Rest timer** | Luna implements and tests the complete timer against the behavior in section 1. **Use `vercel-react-best-practices` and `tdd`.** | Backgrounding preserves elapsed time. Timer controls leave training state untouched. |

Track comfortable completions separately for each prescription and A/B day. Opening the page or manually switching days never records a completion. Preserve the PRD’s difficult-session guidance, four-week retest prompt, and 25+ completion state.

## 4. Publish and verify GitHub Pages

1. **Luna implements the release workflow.** Set Vite’s production `base` to `/pull-maxxing/`, bundle illustrations through Vite, and test the built app at that subpath. Configure pull-request checks and deploy the tested `dist/` artifact from passing builds on `main`. Use the `github-pages` environment and scope Pages deployment permissions to the deploy job. [Vite deployment guide](https://vite.dev/guide/static-deploy.html#github-pages) · [GitHub Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
2. **Luna runs verification and monitors the pipeline.** Run clean installation, lint, type checks, unit tests, and Playwright journeys starting at 0, 7, and 10. Cover storage failure, duplicate check-ins, retests, and backgrounded timers. Follow the deployment through completion and return the run URL and deployed commit.
3. **Luna verifies the public site.** In a fresh signed-out browser, enter 7, locate the reminder and workout, open an illustration, use the timer, submit a check-in, and refresh. Confirm saved progress returns and all assets load. Check the mobile layout on Safari and Chrome.
4. **The primary agent accepts the release.** Review the live phone experience and Luna’s evidence. Record the verified URL in the README and the deployed commit in the release record. If a subsequent deployment regresses, restore the last passing artifact and repeat the live check.

**Release acceptance.** The release is complete when the workout journey passes on the public Pages URL on a phone. The dated checkpoint above records the latest verified state.
