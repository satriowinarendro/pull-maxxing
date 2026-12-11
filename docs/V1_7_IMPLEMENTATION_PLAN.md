# Pull Maxxing v1.7 implementation and release plan

Fix the beginner exercise swap and workout heading focus, give warm-up examples by rep range, explain the plan directly in Learn, preserve accepted increases across alternating days, and align the starting short-set prescription with the coaching examples.

## Workout changes

- **Beginner movement.** Use the displayed single-movement beginner prescription to decide which alternative to offer. When that exercise is foot-supported negatives, offer easy rows. When it is rows, offer foot-supported negatives. Guard against switching to the exercise already displayed, and keep the workout ID and training-day checks. Preserve the chosen starter and its valid saved prescription across same-band retests at 0–2. Keep the active and future prescriptions consistent with the chosen movement, its saved setup and recovery state. Test a fresh max-1 workout and a rows starter followed by a 0→1 retest. [Workout screen](../src/components/WorkoutScreen.tsx) · [Switching and retest logic](../src/training/progress.ts) · [Retests](../src/training/retests.ts)
- **Heading focus.** Keep sending focus to the next step heading so assistive technology announces it, including early check-in and Back. Remove the blue focus box from those programmatically focused headings. Keep visible keyboard focus on buttons, links and other interactive controls. [Workout navigation](../src/components/WorkoutScreen.tsx) · [Focus styles](../src/styles.css)
- **Accepted progression.** Compare workout offers using the same meaning for omitted and unset optional fields. Standalone increases can carry unset fields that disappear in saved progress, which can cause the stale-offer check to discard them on acceptance. Max 4 commonly uses a movement-choice offer whose options already omit those fields. Keep rejecting offers when their actual prescription or setup has changed. Apply an accepted increase to its own day and retain it when the other day is opened or completed. At max 20, complete two Comfortable Day A sessions, choose **Try it** for `15 / 10 / 10`, complete Day B with its usual five sets of six, and confirm Day A opens with the increase. Check the flow across a reload and verify the saved prescriptions and workout history agree. [Offer acceptance](../src/training/progress.ts) · [Saved offer parsing](../src/storage.ts)
- **Warm-up.** Keep gentle movement for 5–10 minutes. Then suggest one brief, easy pulling set, as shown below. Use the active workout to recognize rows, including lighter prescriptions, and use the tested max for the other examples. Use one shared recommendation for the guided step and its expanded Warm-up guide. After the easy set, rest until ready for the working sets. Give people room to skip the practice set if the movement is hard or the setup is unavailable. Keep the separate retest warm-up and rep standard. [Guided Workout](../src/components/WorkoutScreen.tsx) · [Warm-up guide](../src/components/WorkoutWarmupScreen.tsx)

| Active workout | Easy set suggestion |
| --- | --- |
| Rows as the first working movement | A few easy inverted rows at a more upright angle. |
| Tested max 0–4, other active workout | A few easy assisted pull-ups with stable support. Use enough help to keep the reps easy and smooth. |
| Tested max 5–9 | One or two easy strict pull-ups. Use assistance if they feel hard. |
| Tested max 10+ on Day A or Day B | Two or three easy strict pull-ups. Use assistance if they feel hard. |

The transcripts support warming up gently and provide bodyweight warm-up examples for experienced pullers. One testing guide says to warm up just enough before a max test. One athlete used three warm-up sets during a 22→30+ progression and presents it as a personal approach. Beginner coaching sources give easier variations such as rows and assisted pulls. They describe those as training movements and leave a per-max workout warm-up table open. The app examples use those ideas and prioritize an easy effort over a rep target. [Easy test warm-up](references/How%20to%20DOUBLE%20your%20pull-ups%20in%2030%20days%20_Proven%20method_%20_1_.txt#L82-L93) · [Experienced athlete’s example](references/How%20I%20Joined%20The%2030_%20Pull-Up%20Club.txt#L42-L58) · [Beginner movement options](references/Pull%20Ups%20For%20Beginners%20-%20How%20To%20Get%20From%200%20to%205%20Pull%20Ups_.txt#L19-L57)

## Training prescription audit

Start a fresh max 5–9 workout at **6 sets of 2 strict pull-ups**. At 4→5, this raises the strict-only entry from 8 to 12 reps, after max 4’s 6 strict and 10 assisted reps. It also removes the 8→12 starting-volume jump at 6→7. Keep the gradual progression from doubles to triples, the current 8 × 3 cap, and 2–3 minutes of rest with longer rest as needed. Update the product requirements and repository evidence mapping during implementation. [Full transition audit and transcript citations](V1_7_PROGRAM_VOLUME_AUDIT.md) · [Product requirements](PRD.md) · [Evidence mapping](TRAINING_EVIDENCE.md#how-the-findings-map-to-pull-maxxing)

- **0–2.** Keep 2 × 2 foot-supported negatives or 2 × 4 easy rows. For negatives, cue slightly less foot support when descents are consistently smooth and more support when control fades. Keep the strict-rep test separate from the regular workout.
- **2→3.** Keep three strict singles and two sets of five assisted. On the max-3 workout, explain that the singles should stay smooth and the user can continue to assisted work if a strict rep stops being smooth. Cue enough support to make the assisted sets repeatable. Use the existing check-in choices if the user performs less than the displayed dose.
- **9→10.** Keep Day A 7 / 5 / 5 and Day B 5 × 3. Verify the retest preview shows both doses and clarifies that Day A practices a longer first set and Day B repeats short sets. Keep the active recovery path and the day selector.
- **10–30+.** Keep the current Day A and Day B defaults and maintenance targets. Verify the largest Day B rounding step, the independent progression of each day, and the maintenance entry after a retest from progressed max 29.

## Saved progress

Implement one current save format and prioritize straightforward code. Let existing saves load when they already fit the current model. If the new implementation makes older saves incompatible, use the app’s existing clear-progress screen with explicit confirmation. Keep the current release’s check-ins, accepted increases, and workouts consistent across reloads, and preserve each completed workout’s recorded dose during retests. [Save handling](../src/storage.ts) · [Clear-progress screen](../src/App.tsx)

## Learn

**Why this plan?** Explain that easier variations build up to a first clean pull-up, short sets make clean reps repeatable, alternating days practice longer and shorter sets, and a retest measures clean reps in a single set. Keep the explanation focused on how the workout helps.

**Other methods.** Briefly explain weighted pull-ups as strength work and EMOM as starting a short set at each minute. Keep the qualified-coach cue for weighted work and explain the difference between total workout reps and a clean max in one set.

Remove the GitHub links and the transcript-versus-app-default commentary from Learn. Keep the repository evidence for future research. Scapular pull-ups are available in the **Learn** movement picker as a form drill. v1.6 prescribes them in no active workout or warm-up. Keep the guide available and leave it out of the required warm-up dose. [Current Learn screen](../src/components/FormGuideScreen.tsx) · [Working movement schema](../src/training/model.ts)

## Implementation and release checks

Land the plan for review first. Start implementation after the user gives the go-ahead. Use one fresh **GPT-6 Luna subagent at max reasoning effort** for implementation, tests, Git, merge, deployment and the release record. Apply the implementation and browser skills in [AGENTS.md](../AGENTS.md#development) and the [skill links](V1_1_PLAN.md#skills-to-apply). The primary performs the code review on the exact source commit, checks phone behavior before approving publication, then verifies the live app.

- Run typecheck, lint, unit tests, integration tests and the production build. Cover max 0, 1, 3–4, 5–9 and Day A/B examples, the same-band beginner retest, the expanded guide, and Learn summaries. Confirm the displayed prescription is the one saved at check-in. Cover accepting a saved standalone increase, completing the other day first and returning to the updated day. Retain coverage for multi-movement offers and stale offers.
- Check the doses in the [transition audit](V1_7_PROGRAM_VOLUME_AUDIT.md). Cover fresh entry and retests at 2→3, 4→5, 6→7, 9→10, 11→12 and 29→30. Confirm the first earned progression from six doubles, the 9→10 preview from eight triples, and maintenance after a progressed max-29 workout. Test that a lower same-band retest does not inadvertently raise a recovery dose. Use the clear-progress flow if the implementation changes the save format incompatibly.
- Review the production app at 320, 390 and 430 px. Use keyboard and tap navigation to verify headings receive focus with no box, interactive controls retain focus indicators, and the sticky footer remains reachable. Follow each Learn disclosure and verify it offers the summary in place.
- Prepare a PR from current `origin/main` and include this plan if it is still on the plan branch. After primary review, merge the reviewed source, deploy using the normal Pages procedure, and verify the live build and core flows. Record source and artifact SHAs, the Pages run, the live URL and observed results. [Deploy procedure](../AGENTS.md#deploy) · [Release record](IMPLEMENTATION_PLAN.md)
