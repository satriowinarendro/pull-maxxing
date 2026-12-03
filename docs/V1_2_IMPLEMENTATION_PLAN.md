# Pull Maxxing v1.2 · Varsity Ink

**Status: Implemented and verified on `codex/pull-maxxing-v1.2`.**

The v1.2 release adds two beginner techniques, records historical milestone targets and retests, transfers progress with local JSON backups, and replaces the watercolor presentation with Varsity Ink. Use the current PRD for training cases outside this plan. [Product requirements](PRD.md) · [Training evidence](TRAINING_EVIDENCE.md)

## Handoff and ownership

The primary agent prepares and pushes the transcript, original illustrations, licensed local font, mockups, and this plan. Start implementation on a feature branch from that preparation commit. Assign the bulk of runtime changes, tests, and implementation doc updates to one fresh `gpt-6-luna` subagent at `max` reasoning effort. Give it this plan, the checkout path, and the approved assets. Implement in this order: storage and Progress, beginner guides and Training, then the full visual integration. Have Luna give the primary agent each stage's diff, commands, results, and open issues. Return fixes to the same agent and review again until the acceptance checks pass. The primary agent owns GitHub operations, integration review, and the Pages release if requested.

Use the React composition and React best practices skills for component structure and review, TDD at the behavior boundaries, and Web Interface Guidelines for layout and accessibility. Use `agent-browser` if available for exploratory checks. Keep repeatable checks in the existing Playwright suite. Read the linked skill upstream when a local copy is unavailable. [Skill links](V1_1_PLAN.md#skills-to-apply)

## Varsity Ink

Use the approved Training and Form Guide mockups as the visual reference. The wordmark, labels, instructions, and controls are rendered as live text. Keep the app in one light theme. Use a solid cobalt masthead, an italic white wordmark, a three-tab navigation row with a cobalt current underline, clear cobalt headings, and a yellow panel around the first prescription or featured cue. Use comic ink, halftone, and directional strokes in the illustrations. Drawings depict original adult gymgoers in ordinary clothes. [Workout mockup](creative/v1.2/training.png) · [Form Guide mockup](creative/v1.2/form-guide.png) · [Creative references](creative/references/street-fighter/README.md)

| Role | Token |
| --- | --- |
| Page and primary control text | `#FFFEFA` |
| Masthead, headings, primary actions, links, active states | `#1239A0` |
| Body text and type on yellow | `#17191F` |
| Secondary text | `#485165` |
| Control boundary | `#707A8D` |
| Featured cue and prescription | `#FFD522` |
| Errors | `#9A2C2C` |
| Success | `#186344` |

- Load local Bevan Regular 400 and Bevan Italic 400, with Georgia fallbacks and `font-display: swap`. Use italic for the wordmark, upright for page and exercise headings, first prescription, and key Progress figures. Use system sans for body, controls, and timer numbers. Aim for a 28–34 px wordmark, 28–36 px page headings, 21–25 px cue headings, 16 px body, and 40–56 px tabular timer numbers. [Font and license](../src/assets/varsity/type/OFL.txt)
- Keep 16 px phone gutters, minimum 44 px touch targets, 4–8 px corners, and the current centered reading column on wide screens. Use a 3 px cobalt focus ring with a paper gap. Pair status colors with words. Set the browser theme color to cobalt and apply the same palette to forms, offers, history, retest preparation, timers, and recovery.
- The seven-rep Training example must show its ten-rep milestone, four sets of three, and two to three minutes of rest without scrolling at 390 × 844. Keep the existing warm-up, cues, direct guide link, timer, and check-in in reading order. Keep exercise illustrations in the guides, onboarding, and retest preparation. Highlight the featured cue with one angled yellow panel per guide. Keep the optional bar cue clearly labelled.
- Use the artwork manifest below. Import WebPs via Vite with `?no-inline` and keep instructions in live text. Set intrinsic size, show each image uncropped, and lazy load coaching figures. Show the pose phase names as normal text. A negative starts at the top and ends with straight arms, so its phase labels are **Top** and **Bottom**.

### Asset manifest

| Asset | Placement | Dimensions | Alt text |
| --- | --- | --- | --- |
| [first-visit.webp](../src/assets/varsity/first-visit.webp) | First visit | 768 × 512 | Decorative. Use empty alt; the adjacent heading gives the context. |
| [strict-poses.webp](../src/assets/varsity/strict-poses.webp) | Strict · phases | 768 × 512 | Straight-arm hang and chin-over-bar finish side by side, with legs quiet. |
| [strict-shoulders.webp](../src/assets/varsity/strict-shoulders.webp) | Strict · shoulders | 768 × 512 | Rear views of relaxed and gently lowered shoulders, with elbows straight. |
| [strict-control.webp](../src/assets/varsity/strict-control.webp) | Strict · control | 768 × 512 | Athlete holds the top of a pull-up with elbows down and legs still. |
| [strict-bar.webp](../src/assets/varsity/strict-bar.webp) | Strict · optional grip effort | 768 × 512 | Hands grip a straight bar with curved arrows showing the imagined effort at the ends. |
| [foot-poses.webp](../src/assets/varsity/foot-poses.webp) | Foot support · phases | 768 × 512 | Start and finish at the same fixed bar with one foot on a stable step. |
| [foot-support.webp](../src/assets/varsity/foot-support.webp) | Foot support · set up | 768 × 512 | A shoe rests flat on a wide, level step. |
| [foot-control.webp](../src/assets/varsity/foot-control.webp) | Foot support · control | 1080 × 720 | Athlete bends the elbows while keeping the supported foot planted. |
| [foot-bar.webp](../src/assets/varsity/foot-bar.webp) | Foot support · optional grip effort | 768 × 512 | Fixed hands on a straight bar, with one foot supported on the step. |
| [band-poses.webp](../src/assets/varsity/band-poses.webp) | Band · phases | 768 × 512 | Start and finish with the band attached between the hands and under the same foot. |
| [band-support.webp](../src/assets/varsity/band-support.webp) | Band · set up | 768 × 512 | Close-ups show the band anchoring to the bar and passing flat under the shoe. |
| [band-control.webp](../src/assets/varsity/band-control.webp) | Band · control | 768 × 512 | The band supports one foot while the athlete reaches the top with quiet legs. |
| [band-bar.webp](../src/assets/varsity/band-bar.webp) | Band · optional grip effort | 1080 × 720 | Two fixed grips on the straight bar with the band anchored between them. |
| [machine-poses.webp](../src/assets/varsity/machine-poses.webp) | Machine · phases | 768 × 512 | Straight-arm and bent-elbow positions with knees staying on the moving pad. |
| [machine-support.webp](../src/assets/varsity/machine-support.webp) | Machine · set up | 768 × 512 | Both knees rest on the machine pad with feet behind them. |
| [machine-pull.webp](../src/assets/varsity/machine-pull.webp) | Machine · pull | 768 × 512 | Elbows draw down beside the torso while the hands hold the machine grips. |
| [machine-lower.webp](../src/assets/varsity/machine-lower.webp) | Machine · lower | 768 × 512 | Arms reach straight to the handles while knees stay on the pad. |
| [row-poses.webp](../src/assets/varsity/row-poses.webp) | Row · phases | 768 × 512 | Straight-arm and bent-elbow row positions using the same rack height and planted heels. |
| [row-support.webp](../src/assets/varsity/row-support.webp) | Row · set up | 768 × 512 | Close-ups show both hands holding the racked bar and both heels contacting the floor. |
| [row-pull.webp](../src/assets/varsity/row-pull.webp) | Row · chest rise | 768 × 512 | Elbows bend as the chest rises toward the bar, with shoulders, hips, and heels in line. |
| [row-lower.webp](../src/assets/varsity/row-lower.webp) | Row · lower | 768 × 512 | The athlete lowers to straight arms and keeps the heels on the floor. |
| [scapular-poses.webp](../src/assets/varsity/scapular-poses.webp) | Scapular · phases | 1440 × 960 | Two views show a relaxed reach and a small rise driven by the shoulders with elbows straight. |
| [scapular-start.webp](../src/assets/varsity/scapular-start.webp) | Scapular · begin | 768 × 512 | Rear view of a comfortable overhead reach with both arms straight. |
| [scapular-pull.webp](../src/assets/varsity/scapular-pull.webp) | Scapular · small rise | 768 × 512 | Marks at the shoulders show the small movement away from the ears. |
| [scapular-return.webp](../src/assets/varsity/scapular-return.webp) | Scapular · return | 768 × 512 | The athlete returns to a long-arm reach with quiet legs. |
| [negative-poses.webp](../src/assets/varsity/negative-poses.webp) | Negative · phases | 768 × 512 | Foot-supported top position followed by a return to straight arms. |
| [negative-setup.webp](../src/assets/varsity/negative-setup.webp) | Negative · reach top | 768 × 512 | One foot presses into a stable step with the athlete's chin clear of the bar. |
| [negative-lower.webp](../src/assets/varsity/negative-lower.webp) | Negative · lower | 768 × 512 | The athlete lowers under control while a foot stays on the support. |
| [negative-reset.webp](../src/assets/varsity/negative-reset.webp) | Negative · reset | 1080 × 720 | The athlete returns weight to the stable support before starting another rep. |
| [recovery.webp](../src/assets/varsity/recovery.webp) | Retest · recovery | 768 × 512 | Training shoes and a closed notebook sit beside a bench. |
| [warm-up.webp](../src/assets/varsity/warm-up.webp) | Retest · warm-up | 768 × 512 | An athlete lifts one knee in an easy standing warm-up. |
| [clean-set.webp](../src/assets/varsity/clean-set.webp) | Retest · clean rep | 768 × 512 | An overhand pull-up at the top with the chin above the bar and legs quiet. |

## Beginner training and wording

- Persist the existing `Movement` enum, including its use in work sets, offers, and recorded exercises. Introduce a separate `GuideMovement` type for the three programmed moves plus `scapular` and `negative`. Widen App's guide navigation, exercise content lookup, and the movement picker to that type. Use the current direct navigation and heading focus. The assistance selector stays specific to the assisted guide.
- Below the general warm-up and above the strength cards, render **Technique practice** for max 0–4. Show **3 easy scapular pulls** with a direct form link. Cue a small movement that draws shoulders away from ears with straight elbows, feet supported if needed, then a smooth return.
- At max 0–2, follow with **2 controlled negatives with foot support** and its direct form link. Step into the top position on a stable support and lower smoothly with enough help to stay in control. If the setup or lowering is hard to control, practice the lowering on the first two prescribed assisted reps. Show only the assisted-rep lowering option for negatives during a lighter week. At max 3–4, strict reps remain the first strength work.
- Give each new guide a pose pair and three separate illustrated cues. Scapular cues cover the comfortable start, small movement with long arms, and smooth return. Negative cues cover stepping into the top, lowering with foot assistance, and resetting on the stable support. Keep the light-brace and quiet-legs cue in relevant strict and assisted guidance. Keep existing targets, progression, and test standards. Technique practice stays outside check-ins and offers. The starting doses are app defaults. Leave timed max negatives and extra accessories outside this release. [First pull-up transcript](references/HOW%20TO%20GET%20YOUR%20FIRST%20PULL-UP%20%20Most%20Common%20Weakpoints_%20Progression%20_%20Accessories.txt)
- Preserve the internal `solo` key. Use **Today’s workout** without a routine label for the single routine, **Open workout** after check-in, **Workout** in saved entries and confirmations, and no redundant label in its offers. Preserve **Day A** and **Day B**.

Use concise form copy. Keep each guide's stop-on-pain reminder.

| Guide | Setup | Cue |
| --- | --- | --- |
| Scapular pull-ups | Hold a secure bar with an overhand grip. Keep your feet supported if you need help. | Begin with straight arms and let your shoulders reach comfortably. |
| | | Gently draw your shoulders away from your ears. Keep your elbows straight and let your body rise a little. |
| | | Return to the comfortable reach slowly. Keep your legs quiet. |
| Negative pull-ups | Place a stable step within easy reach beneath a secure bar. Use enough foot support to control the lowering. | Step up until your chin clears the bar without craning your neck. |
| | | Keep enough weight on the support to lower smoothly to straight arms. Brace lightly and keep your legs quiet. |
| | | Put your weight back on the support before resetting for the next rep. |

## History and migration

- Use one `history` array in `Progress`. Add the discriminated union `HistoryEntry = WorkoutEntry | RetestEntry`. Workout entries keep their existing fields and add `kind: "workout"` and `target`, with one of `{ kind: "milestone", reps: number }`, `{ kind: "maintenance" }`, or `{ kind: "unrecorded" }`. Derive the target at check-in from `nextMilestone(testedMax)`, including maintenance at 30+. Narrow workout confirmation lookups by entry kind.
- A retest entry has `kind: "retest"`, `id`, `completedAt`, `previousMax`, `newMax`, and `milestoneCrossed: number | null`. Use the same milestone sequence for display and crossing calculation. Pick the highest threshold strictly above the old max and at or below the new max. In the reducer, record any valid retest atomically with the test update. Equal max preserves the workout, offers, and progression and restarts the reminder. Changed max keeps the existing reset behavior and assistance selection. Supply the event ID in `RETEST` alongside the new workout ID, ignore an existing event ID, and disable resubmission with a pending ref and button state until dispatch completes.
- Read v1 and v2 at the same storage key using one JSON decoder shared by restore and local reads. Keep a v1 validation schema. Transform every v1 history row into a workout with an `unrecorded` target, carry all previous state and revision forward, and apply the existing repair for earlier 25+ saves. Write v2 on the next normal write. Keep migrated records as originally logged. Legacy data does not include a retest timeline.
- In Progress, show **All entries** and **Max retests** with the visible count, distinct filtered empty messages, and newest-first date order with stable ordering for ties. Display **Working toward N clean pull-ups**, **Maintaining 30+ clean pull-ups**, or **Target not recorded** on workout rows. Retest rows show the old and new max and any milestone crossed. Keep the filter mounted across a retest. Move the reset key to the retest form or reset its local input after save.

## Export and restore

- Reuse one backup component in Progress, first visit, and saved-data recovery. Present export when a current snapshot is available, including a session-only snapshot. Download its full local JSON as `pull-maxxing-progress-YYYY-MM-DD.json`. Use an object URL and revoke it after the browser starts the download.
- Read the selected JSON file locally. Reuse the shared v1/v2 decoder and preview tested max, test date, workout count, and retest count after validation. Reject a file larger than 5 MiB before reading it and handle browser quota failures at the write boundary. Re-selecting a file replaces only the preview. Show an accessible inline error for unreadable files, invalid contents, and unsupported versions. Make restore an explicit action. If progress exists, summarize what will be replaced, provide **Export current progress** when it can be read, and offer **Replace saved progress** and **Cancel**.
- Keep UI state in the backup component, session coordination in `useProgress`, and persistence in `storage.ts`. Capture the raw local save at preview time plus the current session-only snapshot identity when applicable. Re-read under the existing Web Lock, compare that raw value, and perform one write with the destination revision plus one. Start at revision 1 if missing or unreadable. Keep the pre-write check as fallback without Web Locks. If the save or session-only snapshot changed, refresh the replacement summary and require a fresh confirmation. Preserve the selected file on write failure so the user can retry. Update app state only after storage succeeds. Announce **Progress restored** and avoid a double write while a restore is pending.

## Acceptance and release

1. Verify all old rep bands, training plans, rest timers, and offers, plus the technique sequence, fallback, lighter-week handling, guide focus, and visible wording. Verify each image loads under the production subpath and inspect grips, limb continuity, bar and step contact, phase direction, and readable cues on a phone.
2. Verify workout targets persist after retest, unchanged and lower retests appear, milestones are recorded when crossed, filtering stays selected, and a replayed history ID produces one row. Cover v1 migration, existing 25+ snapshots, v2 reload, full backup round trips, restore with and without existing progress, cancel, invalid file, failed write, and concurrent write.
3. On Node 24 run `npm ci`, `npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run build`, and `npm run test:e2e`. Use Chromium and WebKit, 390 × 844 and 320 px, enlarged text, keyboard, forced colors, reduced motion, and an image-blocked guide. Compare the integrated Workout and guide to the approved boards and check the other app states for leftover watercolor styling.
4. Update the PRD, training evidence, and future-ideas status with the implemented behavior. The primary agent reviews the integration branch and publishes the verified code branch. Release follows a separate request and uses `npm run deploy` from verified `main`, with the published Pages run and live build confirmed. [Pages procedure](IMPLEMENTATION_PLAN.md#verification-and-pages-release)
