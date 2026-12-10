# Pull Maxxing v1.6 implementation and release plan

Use **B’s labeled progress line** with **C’s sticky bottom buttons**. The progress line shows what’s in today’s workout, and the footer moves through it. Remove the in-app rest timer and keep the rest instructions beside the working sets. [Design drafts](creative/workout-wizard/boards.png) · [Interactive comparison](creative/workout-wizard/boards.html)

## Progress line and labels

- Replace the clickable **Workout order** panel with one straight line of dots and a label under each dot. Build it from the active workout’s prescribed order. Use a semantic ordered list named **Workout progress**, with `aria-current="step"` on the current item. Dots show position in the flow. Use an outline and bold label for the current step. Earlier dots may be muted, with no completion checkmarks.
- Use compact labels for the known steps so they fit before truncation. Apply a single-line ellipsis to the label only. Give each grid column an equal share of the available width with a zero minimum, and set `min-width: 0`, `white-space: nowrap`, `overflow: hidden`, and `text-overflow: ellipsis` on the label. Keep the dot centers in one row and size the connecting line independently of the labels.
- Give assistive technology the full step names. Show the full movement name in its screen heading and in the corresponding next button. At larger text sizes, allow the content and action buttons to wrap. The progress labels remain single-line.

| Full name | Progress label |
| --- | --- |
| Warm up | Warm up |
| Strict pull-ups | Strict |
| Assisted pull-ups | Assisted |
| Foot-supported negatives | Negatives |
| Inverted rows | Rows |
| Check in | Check in |

A starter workout shows **Warm up → Negatives → Check in**, with **Rows** as the fallback middle step. A max-4 workout shows **Warm up → Strict → Assisted → Check in**. Days A and B each have a three-dot workout with **Strict** in the middle. Switching training days resets the flow to **Warm up**. Switching the beginner movement before the sets updates the progress label and the working card together. [Current workout state and route](../src/components/WorkoutScreen.tsx)

## Sticky footer

- Use one shared bottom action area across the guided workout. The main action names its destination, such as **Go to strict pull-ups**, **Go to assisted pull-ups**, or **Go to check-in**. Show **Back** after warm-up. Keep the early **Go to check-in** action visually secondary whenever check-in isn’t already the main destination. From early check-in, **Back** returns to the screen that opened it. Keep the check-in choices in the check-in content.
- Anchor the footer to the visible bottom edge on short steps and keep it sticky as longer content scrolls. Use an opaque surface and safe-area padding. Reserve its space in the layout so users can scroll every control above it and keep focus visible. Allow the footer to grow when text wraps, including on narrow phones with enlarged text.
- Move focus to the destination heading when a footer action changes the step. Preserve the step, scroll position and originating control on return from a form or warm-up guide. Keep **Difficult** and **Changed today** available from early check-in, with the current prescribed workout as the context.

## Rest timer removal

- Remove the timer from Workout, then remove the unused `RestTimer` component and its dedicated styles. Keep the rest interval or recovery cue next to each exercise, including the distinct Day A and Day B guidance and the beginner cue to rest until ready to repeat clean reps. Keep **Form and rest tips** available.
- Update the integration tests that use the old clickable route and timer. Verify the user can follow the footer, skip to check-in and backtrack, return from guide help, and read the prescribed rest interval. Reuse the existing workout data and training rules.

## Execution and review

When execution starts, assign one fresh **`gpt-6-luna` subagent at `max` reasoning effort**. Luna owns implementation, documentation related to the change, tests and browser checks, Git and pull request work, merge, deployment, Pages monitoring, live smoke checks, and the release record. The primary finalizes the plan, reviews the candidate and approves the reviewed tree for publication, then verifies the live evidence. Send fixes back to the same subagent.

Give Luna [AGENTS.md](../AGENTS.md#development) and tell it to apply the implementation skills listed there. Use **vercel-composition-patterns** and **vercel-react-best-practices** for the React work, **tdd** for navigation and timer-removal behavior, **web-design-guidelines** for focus and mobile layout, and **agent-browser** for browser checks that the React tests can’t cover. Use **grill-me** if an unresolved product decision comes up. Read the linked guides if any are unavailable locally. [Skill links and guidance](V1_1_PLAN.md#skills-to-apply)

1. **Candidate.** Luna starts from current `origin/main` on a dedicated branch, implements the selected design and supplies a clean diff, candidate SHA, and screenshots of the beginner, max-4 and Day A/B flows. Run the repository’s typecheck, lint, unit tests, integration tests, and production build.
2. **Review.** Review the exact source diff in the candidate pull request for behavior, accessibility, and non-obvious navigation or CSS trade-offs. Verify the three- and four-step layouts at 320, 390 and 430 px and with enlarged text. Check genuine truncation with an oversized label, full accessible names, focus on step change and return, and a bottom bar that stays reachable while leaving room to scroll and focus all controls. Exercise early check-in and Back, saved outcomes, beginner switching, and both rest ranges. Verify that saved check-ins reflect the displayed prescription before approving the candidate.
3. **Release.** After primary approval, Luna merges the reviewed source through the normal repository path, revalidates if the merge changes the reviewed tree, and runs `npm run deploy` from verified `main`. Wait for GitHub Pages to report success, match the served app to the reviewed build, and smoke-test the live flow in an isolated browser. Record the source and Pages artifact SHAs, deployment run, URL, and verification results. The primary checks the published build and release record. [Deploy procedure](../AGENTS.md#deploy) · [Release record](IMPLEMENTATION_PLAN.md)
