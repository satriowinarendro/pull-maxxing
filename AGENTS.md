# Pull Maxxing

Pull Maxxing is a mobile-first React, TypeScript, and Vite app that turns a tested clean pull-up max into a workout, tracks check-ins, and offers a four-week retest. Progress is stored in the browser. Start with `src/training/program.ts` for prescriptions and `src/training/progress.ts` for progression, feedback, and retests. Exercise cues and illustrations are mapped in `src/exerciseContent.ts`.

## Project docs

| Read | When |
| --- | --- |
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
- Run `npm run typecheck`, `npm run lint`, `npm run test:unit`, and `npm run test:e2e` as appropriate to the change. Playwright covers Chromium and WebKit. Install their binaries with `npx playwright install chromium webkit` when needed.
- Use `vercel-composition-patterns` and `vercel-react-best-practices` for React work, `tdd` for behavior changes, and `web-design-guidelines` for accessibility and phone layout. Use `agent-browser` for exploratory browser checks and `grill-me` when a new product decision needs user input. The skill links and use cases are in the [v1.1 plan](docs/V1_1_PLAN.md#skills-to-apply).
- For implementation delegated under the v1.2 plan, use one fresh `gpt-6-luna` subagent at `max`. The primary agent reviews integration, sends fixes back to the same agent, and handles Git and release work. See the [handoff](docs/V1_2_IMPLEMENTATION_PLAN.md#handoff-and-ownership).

## Deploy

Run release checks locally. Publish a release by running the deploy command manually.

1. Use the verified release commit on `main`. Run the release checks in the [implementation plan](docs/IMPLEMENTATION_PLAN.md#verification-and-pages-release).
2. Run `npm run deploy` from the repository root. It builds `dist/` and pushes it to `gh-pages`. GitHub Pages serves that branch from its root. The Vite base is `/pull-maxxing/`, and app tabs use hash navigation.
3. Wait for the built-in Pages publishing run to succeed and confirm the public URL serves the new build. [Live app](https://satriowinarendro.github.io/pull-maxxing/)
