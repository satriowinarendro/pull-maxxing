# Pull Maxxing

Pull Maxxing is a mobile-first React, TypeScript, and Vite app that turns a tested clean pull-up max into a workout, tracks check-ins, and offers a four-week retest. Progress is stored in the browser. Start with `src/training/program.ts` for prescriptions and `src/training/progress.ts` for progression, feedback, and retests. Exercise cues and illustrations are mapped in `src/exerciseContent.ts`.

## Project docs

| Read | When |
| --- | --- |
| [v1.4 implementation and release plan](docs/V1_4_IMPLEMENTATION_PLAN.md) | Working on the qualitative workout check-in, v4 saves, phone design, or v1.4 release. |
| [v1.4 creative direction](docs/creative/v1.4-one-workout/PROPOSAL.md) | Implementing or reviewing Workout, Learn, Progress and their phone layouts. |
| [Product requirements](docs/PRD.md) | Changing training rules, milestones, saved progress, or the original user flows. |
| [v1.2 implementation plan](docs/V1_2_IMPLEMENTATION_PLAN.md) | Implementing Varsity Ink, beginner technique practice, history, and progress backups. |
| [v1.1 plan](docs/V1_1_PLAN.md) | Changing the form guides, workout cues, or retest preparation. It covers copy, component ownership, and acceptance checks. |
| [v1.1 creative direction](docs/V1_1_CREATIVE_DIRECTION.md) | Looking up the former watercolor design. The screen boards are under [creative](docs/creative/v1.1/). |
| [Original creative direction](docs/CREATIVE_DIRECTION.md) | Looking up the v1 design or its original screen boards. |
| [Implementation plan](docs/IMPLEMENTATION_PLAN.md) | Looking up the v1 implementation, release record, or GitHub Pages procedure. |
| [Training references](docs/references/) | Checking the source transcripts before changing exercise guidance. Distinguish coaching examples from app defaults. |
| [Training evidence](docs/TRAINING_EVIDENCE.md) | Tracing the current program and form guidance to specific passages in the transcripts. |
| [Future ideas](docs/FUTURE_IDEAS.md) | Picking up unplanned ideas for later review. |

## Development

- Use Node 24 and `npm ci`. Run `npm run dev` for local development. Run `npm run build` and `npm run preview` to inspect the production build under `/pull-maxxing/`.
- Run `npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run test:integration`, and `npm run build` for release verification.
- React integration tests render the real `App` with browser storage. Use React Testing Library queries by role and accessible name first, then labels or text; drive actions with `userEvent.setup()` and await each interaction. Use `findBy*` for asynchronous UI and mark each jsdom test file with `// @vitest-environment jsdom` so unit tests keep the Node environment. The [React Testing Library guide](https://testing-library.com/docs/react-testing-library/intro/) and [user-event setup guide](https://testing-library.com/docs/user-event/setup/) are the references. Do not use jsdom tests to claim visual layout or cross-engine behavior.
- Use the [agent-browser skill](https://github.com/vercel-labs/agent-browser/tree/main/skills/agent-browser) for simple targeted manual end-to-end checks only when unit and RTL tests cannot cover an affected behavior. Examples include phone-width layout or enlarged text, real keyboard focus or timer backgrounding, production `/pull-maxxing/` asset loading, and browser-native behavior such as the file picker. Keep these checks focused on the changed surface.
- Use `vercel-composition-patterns` and `vercel-react-best-practices` for React work, `tdd` for behavior changes, and `web-design-guidelines` for accessibility and phone layout. Use `grill-me` when a new product decision needs user input. The skill links and use cases are in the [v1.1 plan](docs/V1_1_PLAN.md#skills-to-apply).
- For v1.4 execution, use one fresh `gpt-6-luna` subagent at `max` effort for implementation, verification, Git and release. The primary reviews the work against the plan and boards, releases the review gates and checks publication evidence. [v1.4 ownership](docs/V1_4_IMPLEMENTATION_PLAN.md#ownership-and-order-of-work)
- For implementation delegated under the v1.2 plan, use one fresh `gpt-6-luna` subagent at `max`. The primary agent reviews integration, sends fixes back to the same agent, and handles Git and release work. See the [handoff](docs/V1_2_IMPLEMENTATION_PLAN.md#handoff-and-ownership).

## Deploy

Run release checks locally. Publish a release by running the deploy command manually.

1. Use the verified release commit on `main`. For v1.4 use its [verification checklist](docs/V1_4_IMPLEMENTATION_PLAN.md#verification-and-acceptance) and [publication procedure](docs/V1_4_IMPLEMENTATION_PLAN.md#publish-to-github-pages). The [v1.3 acceptance checks](docs/V1_3_IMPLEMENTATION_PLAN.md#acceptance-and-accuracy-checks) apply to v1.3 maintenance releases.
2. After the review gate is released, run `npm run deploy` from the repository root. It builds `dist/` and pushes it to `gh-pages`. GitHub Pages serves that branch from its root. The Vite base is `/pull-maxxing/`, and app tabs use hash navigation.
3. Wait for the built-in Pages publishing run to succeed and confirm the public URL serves the new build. [Live app](https://satriowinarendro.github.io/pull-maxxing/)
