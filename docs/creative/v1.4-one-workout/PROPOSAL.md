# One workout, one check-in

Creative direction · 4 December 2026

Use the [final v1.4 implementation plan](../../V1_4_IMPLEMENTATION_PLAN.md) for release behavior and data decisions. Older saves use the existing unreadable-save screen and its warned clear action.

Keep Varsity Ink's confident cobalt masthead, Bevan headings and one yellow prescription. Give that identity room to breathe. The product should answer three questions quickly: **What am I doing today? How did it feel? What changes next time?** It should not ask someone to reconstruct a workout in a spreadsheet.

[Open the clickable screen gallery](boards.html) · [Everyday board](01-everyday.png) · [Next-step board](02-next-step.png) · [Retest board](03-retest.png) · [Progress board](04-progress.png) · [Flow map](05-flow.png) · [What happens at a plateau](06-plateau.png) · [Mobile help flow](07-mobile-help.png) · [Saved About right tips](07d-saved-tips.png)

These are original, rendered design drawings: exact-layout phone compositions with live text, the existing Varsity Ink exercise illustrations, and working links between the proposed states. They are not screenshots of implemented behavior. The gallery and PNGs are the review artifact; this document supplies semantics that a static drawing cannot establish. The visual HTML is confined to this proposal directory and is not app code.

## The recommendation

1. **One ordinary bodyweight route.** Use the current v1.3 bodyweight prescriptions, progression bounds, recovery priority and retest rules. Label bodyweight where it matters. Assistance is named for beginner exercises and cannot be confused with a strict tested max.
2. **Four clear outcomes without a rep form.** Comfortable and About right explicitly mean “As planned.” Difficult does not claim completion. Changed opens a short qualitative sheet. No outcome is translated into invented set-by-set actuals.
3. **One proposed change at a time.** A saved session can produce a single next-workout offer with before/after and two actions: accept, or repeat. A difficult session replaces a pending increase with recovery help. Nothing changes just because the suggestion appeared.
4. **Keep tests distinct.** Only a clean, consecutive, unassisted bodyweight test changes the tested max. Its number input lives on a dedicated page with preparation, then a separate preview. Daily feedback has no numeric input.
5. **Keep the active plan focused on bodyweight workouts.** Cover weighted practice and EMOM in a short “Other methods” explanation in Learn. The [weighted pull-up evidence](../../TRAINING_EVIDENCE.md#what-the-sources-support-for-weighted-pull-ups) supports keeping the existing bodyweight long- and short-set days. Leave out the load chooser and timed-volume mode. Keep the rest timer.

This is a proposed scope revision to v1.3, not a claim that its optional paths are unsupported. Source-backed methods do not all need to be app modes. Weighted work can be discussed as a method that calls for suitable experience and qualified instruction, particularly for younger trainees. No load suggestion, load challenge or strength ranking belongs on these screens.

## What the four crowded screens become

| Current friction | Replacement | Where detail goes |
| --- | --- | --- |
| Check-in expands into reps, skip controls and load fields | Four large, stacked outcomes; first two explicitly confirm the plan | Changed sheet for qualitative categories |
| Plateau disclosure opens methods, weighted settings and checkboxes | “Keep this workout” remains the default; one next-step card if eligible | A single optional “Review what’s holding you back” action opens one relevant form or recovery cue; see the plateau decision table below |
| Retest number, preview heading and CTA compete | Input page → plan preview → saved result | Preparation and why-the-plan-changes are separate sections/pages, never nested under the numeric field |
| History repeats Prescribed/Actual across many rows | One useful sentence per event; test events visually distinct | Open a row for the original plan, outcome and target |

## Information architecture and hierarchy

Keep three tabs, with proposed label changes **Training → Workout** and **Form guide → Learn**; **Progress** stays. This is a naming choice, not an additional destination. Preserve the existing direct guide links and exact return-to-workout behavior. The masthead is 64 px, the tab row 44 px. No persistent bottom navigation, floating multi-action toolbar, streak bar or duplicated readiness dashboard. The main reading column is at most 560 px on wide screens; the boards use 390 × 844.

**Workout** has a goal line, today's exercise and dose, rest, a single quality cue and four check-in outcomes. A small Warm up link opens preparation and returns to the same workout. **Form and rest tips** opens the shared four-choice help page and returns to the same scroll position and pending workout. Specific movement-guide links keep their descriptive names and open the illustrated guide directly. The rest timer is an optional utility beside the rest interval, never a workout completion gate. Check-in is always available without starting or finishing a timer.

**Learn** holds the existing movement guides. Each guide leads with a short demonstration and one cue, then the other cues. “Why this plan?” gives a short method explanation, an explicit product-default sentence and linked evidence. “Other methods” describes the limits of the transcript collection; it does not activate an alternative mode.

**Progress** leads with the most recent clean test, date and goal, followed by a retest action and compact history. V4 backup controls and Clear progress live under Manage progress, outside the ordinary timeline. Keep the clear warning and stale-save checks.

## Screen specification and exact copy

### 01 · Ordinary workout / direct check-in

Example is a new tested max of 7. Name the movement **Strict pull-ups** in the main heading. Show “Working toward 10 in a row” separately from “Tested max 7.” The yellow dose panel reads **6 sets of 2** and “12 planned reps · bodyweight.” This is the v1.3 entry, not the former four-triples board. Unequal sets use a short sequence with “reps per set,” for example “3 · 2 · 2 · 2 · 2 · 2”; uniform sets always use the shorter sets-of-reps expression. Never show a session total as the next milestone.

Below it: “Rest 2–3 min · longer if needed” and “Keep each rep clean. Stop if pace or range changes.” A compact form-help link sits with the cue. Then four 54 px-or-taller stacked tap targets:

- **Comfortable** — “As planned · room for about 2 more.”
- **About right** — “As planned · clean, with less room left.”
- **Difficult** — “Too hard, or form made me stop.”
- **Changed today** — “Changed for time, setup or another reason.”

“As planned” means every required strength set at the displayed dose and stated setup, completed cleanly. This definition appears on first check-in help and remains reachable from the label. Optional strict singles at max 1, optional drills and the rest timer are excluded. Comfortable is an estimate of reserve, not a measured rep count; do not promise that a person could perform exactly two additional reps.

Tap Comfortable or About right to save directly, without another mandatory screen or checkbox. Difficult also saves directly as a difficulty report, with completion unspecified. Choose Difficult when fatigue, pace or form made the session too hard or caused an early stop. Choose Changed for adjustments due to time, equipment, a different setup or another reason. Neither asserts completion; if difficulty caused the modification, Difficult is the clearer choice. Changed opens a sheet because one small category can improve the next suggestion; saving without a category remains possible. A saved state replaces the outcomes with “Check-in saved,” the outcome, Undo and the next action. Buttons lock while saving. Reopening does not submit another check-in for the same workout ID.

The default board fits the important content at 390 × 844. On a 320 px phone or enlarged text, content grows vertically in normal document flow. Never shrink body text, force the outcomes into a two-column grid, or cover content with a sticky CTA.

### 02 · Changed today

Use a focused sheet/page with a visible Back control, title “A different kind of session” and copy “That still counts as showing up. Your plan can stay the same.” Categories are optional, full-width single-select buttons: **Did less / Changed support / Swapped a movement / Something else**. A selected category gets a cobalt outline, checkmark and text. No per-set entry, keyboard or load field appears.

Primary action: **Save changed session**. Secondary: **Back to check-in**. Save a “Modified” outcome and the optional category, not actual reps. Default next action is Repeat this workout; no new increase is earned. If the person chooses “Changed support,” offer a separate, optional **Use this setup next time** after save. It names the assistance method or row setup, preserves the prior reference where known, and starts a new comparison only if accepted. Merely reporting a change does not silently change the saved plan.

The check-in records the overall outcome and optional category. The saved details show **No exact reps recorded**.

### 03 · Saved / repeat

“Check-in saved” uses a small success icon and text, not a celebratory full-screen animation. Show **Comfortable · as planned** and “The same workout is ready for next time.” **Open next workout** returns to the plan. A secondary **Undo check-in** is available until a later dependent action is accepted; it reverses the entry and its derived streak/offer atomically. After such an action, use a clearly scoped correction flow rather than a misleading Undo. Undo never silently rewrites later history.

One comfortable session does not display a progress meter that pressures a second; when an offer is earned, name the two comparable sessions in the offer explanation. About right records a repeatable reported-complete prescription, but does not earn a comfortable progression step.

### 03a / 07D · Optional tips after a successful repeat

[Standalone saved screen, 390 × 844](07d-saved-tips.png) · [Gallery state 07D](boards.html#about-right-invitation)

From the **second consecutive comparable About right report onward**, show a quiet tips link on each qualifying saved check-in. About right means a clean, as-planned session. The first report uses the ordinary saved state. Keep the invitation focused on the next workout.

Keep the hierarchy exact: saved outcome and unchanged plan → primary **Repeat workout** → the sentence **“Want your next workout to feel smoother?”** → secondary text link **“Form and rest tips”**. The link opens the existing shared four-choice page (Grip / Starting / Finishing / Overall fatigue); no new questions, logger or program catalog. Do not show a two-session counter, warning badge or diagnosis. Eligible Undo remains available. The example uses a solo plan of six doubles and a tested max of seven, both unchanged.

**Eligibility and repetition.** Count reports for the same ordinary day, prescription and setup in the current test cycle. Track A-to-A and B-to-B independently. An intervening other-day session leaves this day’s sequence intact. A different same-day outcome, a changed prescription or setup, or a new test cycle resets the sequence. Derive eligibility from the streak and show the link on the second, third and each subsequent qualifying save. It stays inline when the user returns to that saved check-in. Opening tips leaves later qualifying check-ins eligible. The two-report rule is an app design choice.

**Priority.** Suppress this invitation during a lighter week or active recovery, and whenever a cap, retest or recovery prompt already takes priority. Show at most one optional prompt at a time. On-demand Form and rest tips stays available throughout. The invitation itself changes no training, progression or recovery state.

**A/B scheduling:** this nudge does not repeat Day A in place of the next scheduled Day B. Keep the usual next-day action and label clear (for example, **Open Day B** / “Day A stays at [dose] for its next turn”). **Repeat workout** is the primary label in the solo example, where the next workout is the same prescription; preserve the normal next-scheduled-day wording when another day is due. In either case, the quiet tips sentence sits below that primary action and cannot change scheduling.

**Return and undo.** Retain the originating saved-check-in state, day, dose, setup and scroll position. Selecting a cue or returning adds no workout event, actual reps, max result or plan change. The existing easier-dose preview may be reached from the fatigue cue, and applying it requires explicit acceptance. After an eligible Undo, derive visibility from the restored check-in state. An Undo stays unavailable when later actions depend on that check-in.

Use **Form and rest tips** for interactive links opening this shared page, including Workout and post-cap help. Preserve specific links such as **Scapular pull-ups guide** when they go directly to an illustrated movement guide.

### 04 · Progression offer

Separate from the check-in buttons and visually lighter than the yellow workout slab. Title **A small step for next time**. One before/after block: “Now: 6 sets of 2” → “Next: 3 · 2 · 2 · 2 · 2 · 2.” Label “13 planned reps · +1 total.” Explanation: “Two comfortable sessions at this plan. Your tested max stays 7.” Actions **Try this next time** and **Repeat 6 sets of 2**. Both finish the flow and return to Workout; repeat is a real choice, not a dismiss icon.

Accepting creates a future prescription, never a completed workout. The same difference presentation applies to assistance and rows, naming only one movement that changes. At 0–2 the default offer is assisted reps; at 3–4 it is strict work. “Choose another movement” opens a small list only when another movement actually qualifies, then returns to the same offer. It never places several simultaneous increases on the default screen.

### 05 · Recovery offer / return

Example is Day B at max 10: 3 · 3 · 3 · 3 · 3 becomes **2 · 3 · 3 · 3 · 3**. Show “One fewer rep next time” and “Build back toward 5 sets of 3 when this feels comfortable.” Actions **Use the easier workout** / **Keep my current plan**. A fresh Difficult outcome invalidates a pending increase. The app does not assume a difficult session was complete or compute an “actual total.”

After two comfortable sessions on the reduced dose, offer **Return to 5 sets of 3**, not “Level up.” Restore the prior comparable dose before adding the sixth set. A second reduction retains the original return target and reverses the latest reduction first. This is meaningful recovery progress, including at 30+.

After repeated difficult outcomes, offer a seven-day lighter period as its own proposal, with an end date and fewer sets preview. The active workout says **Lighter week · through [date]**. Progression and restoration are paused; expiry resumes the underlying routine, including accepted reductions. “Take more recovery” is a valid neutral action. Pain guidance stays short and practical: “Pain? Stop that movement.” A report of pain does not generate a harder or forced retry suggestion.

### 06 · Beginner, tested max 0–4

Use the plain section headings **Practice** and **Strength**, with Warm up as a small preparatory link and Check in after the work. Do not number these headings: a “3” should be unmistakably a dose, never a competing stage number. Within Practice, each exercise has four distinct levels: **Scapular pull-ups** (exercise name), **3 easy reps** (separate compact dose line), a short cue with a left rule, then space before the next exercise. The second exercise is **Foot-supported negatives**, with **2 reps** on its own line. No number is attached to the exercise heading.

The full approved scapular illustration moves into the existing linked form-guide panel, drawn below the phone examples on board 02. It remains uncropped, with live phase labels, and returns to the same workout. This keeps the ordinary zero-rep workout concise and gives both strength doses priority in the first viewport: **Assisted pull-ups · 2 sets of 5** and **Rows · 2 sets of 6**, with known support/setup references. Strength has its own clearly separated heading; only the assisted prescription uses the yellow slab. Do not make every exercise a competing display heading. Normal document flow and scrolling still apply to longer text or smaller screens.

The scapular cue says “Keep arms straight. Gently move shoulders away from your ears.” The negatives cue says “Step to the top. Use foot help to lower smoothly.” About three seconds may appear in the expanded guide as guidance, not a required timed test or a new field. If control is difficult, practice the lowering phase on the first two assisted reps. During a lighter week show that fallback directly. Form help may substitute a supported top-position cue for a finishing difficulty, keeping total skill work small.

**Terminology checked against the raw transcripts:** source 13 explicitly says **“negative pull-ups”** at lines 54–55 and **“negatives”** at lines 114–118. Sources 08 and 09 call the same lowering-only method **“eccentric pull-ups”** / **“eccentric reps”** and describe a controlled 3–5-second descent. Use **Negatives** as the exercise name; “lower” or “lowering phase” remains appropriate in explanatory cues, not “lowerings” as an exercise label. The two foot-supported practice reps are the app’s small skill dose, not the six-sets-of-two eccentric program from those sources. [08 terminology](../../references/How%20to%20DOUBLE%20your%20pull-ups%20in%2030%20days%20_Proven%20method_%20_1_.txt#L147-L152) · [09 terminology and tempo](../../references/How%20to%20Increase%20PULL-UP%20STRENGTH%20-%20Full%20Program_%20Reps%20_%20Sets%20to%20Get%20Better%20At%20Pull%20Ups%20_%20Chin%20Ups.txt#L802-L838) · [13 exercise name](../../references/Pull%20Ups%20For%20Beginners%20-%20How%20To%20Get%20From%200%20to%205%20Pull%20Ups_.txt#L54-L55) · [13 “negatives”](../../references/Pull%20Ups%20For%20Beginners%20-%20How%20To%20Get%20From%200%20to%205%20Pull%20Ups_.txt#L114-L118)

At max 1 one fresh strict rep remains optional; at 2 one or two separated singles remain optional, stopping if the first is slow. At 3–4 strict work leads the strength section. These distinctions come from v1.3 and must survive the simplified presentation. “15 rows” or a longer descent can never become a strict max or award the first-pull-up milestone. A changed support setup breaks comparability even if the rep numbers are unchanged.

### 07–09 · Retest / preview / result

The retest input page is titled **One clean set**. A distinct “BODYWEIGHT RETEST” eyebrow, the existing two-phase strict pull-up illustration with live Start/Finish labels and three concise cues separate it from a workout: “Start with straight arms,” “Chin clears the bar; no swing,” “Return under control.” Preparation is available before the test: warm up, recover, then test fresh with the same grip and standard. No stopwatch, load control or session-volume counter appears.

The single numeric input is labelled **Clean reps in one set** with helper “Unassisted bodyweight reps only.” It accepts zero as a valid result; blank is not zero. Below the input: a minimum 24 px break, then **Preview my plan**. Validation is inline and specific; reject invalid numeric formats rather than converting them silently. Do not replace real high values with an assumed cap or silently clamp to 30. A confirmation for an unusual entry may restate the number and standard, but it must not shame or discard a valid result.

Preview is a separate page. It states the proposed result first, then the plan effect, then Save. Examples:

| Result | Preview copy / consequence |
| --- | --- |
| Same, 7 → 7 | “Same max. Keep your current workout.” Record the test/date; preserve comparable targets and recovery. Restart reminder. |
| Higher within same structure, 6 → 7 with established 6 × 3 | “New test: 7 clean reps. Keep your repeatable 6 sets of 3.” Higher tested max alone does not advance the workout. |
| Structure change, 9 → 10 | “Two different workout days.” Day A 7/5/5 with 3–5 min rest; Day B 5 × 3 with 2–3 min rest. Explain longer-set practice versus short repeatable sets. |
| Lower, 10 → 8 | “Use a plan for your current test.” Preview 6 × 2 unless smaller comparable active targets apply. Keep history; remove incompatible future increases. |
| 29 → 30 | “Your goal changes to maintenance.” Preview A 21/15/15 and B 5 × 9. Explicitly identify these as app defaults. |
| Any result during recovery | “Your lighter week continues through [date].” Preview the effective lighter workout, not only the underlying baseline. Preserve/clamp comparable recovery targets. |

Separate the result heading, input/summary, cards and CTA by 24–32 px. “Edit result” returns to the populated input without saving. Saving atomically records the retest and plan; the result screen says **7 clean reps recorded** and states what the next workout will be. It links to Workout and the retest history event. No milestone is announced for a daily check-in. A clean 31 is displayed as 31 even when maintenance is based on 30.

### 10 · History

Use a compact timeline with date groups, filters **All / Retests**, and one row per event. A workout row reads “Workout · Comfortable,” then “6 sets of 2 planned · as planned.” A modified row reads “Workout · Changed today,” then “Did less · exact reps not recorded.” A retest row is visually distinct: “Clean test · 6 → 7” with “One consecutive bodyweight set.” Avoid repeating the goal on every row when it can be reached in details.

A row opens an event detail sheet with the date, original plan, reported outcome and target at the time. Qualitative reports show **No exact reps recorded**. Retest details show the entered clean bodyweight max.

Use plausible, internally consistent sample data in the design: 6 → 7 tested reps, twelve planned workout reps. Test fixtures such as 99 must not appear in the normal demo. Real values, however, must survive export/restore and history. Empty All: “Your first check-in will appear here.” Empty Retests: “No retests recorded yet.” Loading/saving is announced; save failure keeps the outcome available for retry and explains whether the session is only stored for this visit.

### 11 · 30+ maintenance

Headline **Keep it repeatable**; eyebrow **MAINTENANCE**. Show “Latest clean test 31” separately from the planned Day A 21/15/15. A short explanation says “This app uses a repeatable plan based on 30. The sources do not establish a maintenance dose.” That sentence belongs in the expandable Why this plan section, with a shorter “Maintenance is an app default” visible on the card.

There is no endless overload, larger external-load upsell or 31-rep workout assumption. At baseline Comfortable keeps the plan. After an accepted reduction, the same comfortable reports can earn restoration to the prior maintenance dose. A new clean retest records its actual value. Above-30 skills are a different goal and are not bolted into this screen.

## Visual system and interaction states

| Role | Specification |
| --- | --- |
| Paper / ink | #FFFEFA / #17191F |
| Cobalt / yellow | #1239A0 / #FFD522; one yellow dose slab per screen |
| Secondary / line | #485165 / #707A8D; subtle section dividers may use #D8DCE5, never as the only control boundary |
| Success / error | #186344 / #9A2C2C, always paired with words or icons |
| Display | Existing local Bevan; italic wordmark 26–28 px, page heading 26–30 px, dose 28–34 px. No condensed decorative body type |
| Body / controls | System sans 16 px, 1.4–1.5 line-height. Secondary 14 px minimum; no essential 11 px labels |
| Spacing | 16 px phone gutters; 12–16 px inside form blocks; 24–32 px between groups; 8 px only between related stacked choices |
| Controls | At least 44 × 44 px; prefer 52–56 px outcome rows; full-width primary CTA; 6 px corners; no inline checkbox clusters |
| Borders / focus | 1–2 px boundaries. 3 px cobalt focus outline plus 2 px paper gap. Hover uses pale cobalt; selected includes checkmark/text; no color-only status |
| Motion | No required movement. Optional brief fade; respect reduced motion. No confetti, pulsating timer or urgency effect |
| Layout | Normal flow; no fixed height for text cards in implementation. Gallery frames demonstrate the intended viewport, not hard-coded runtime card heights |

### Exercise art: continue the existing Varsity Ink set

The supplied guide screenshot is the visual reference for all movement artwork: cream paper, a clearly drawn adult in ordinary blue training clothes, strong dark comic contours, ink and restrained halftone shadows, a cobalt bar/rack, and small yellow accents. Favor consistent front, rear or three-quarter instructional viewpoints. Keep anatomy, grip, apparatus contact and phase differences legible. These illustrations teach a movement; do not add body-comparison, physique-ranking or appearance-oriented treatment.

**Reuse before redrawing.** These two movements already have accurate artwork in the repository. This revision reuses the source WebPs directly, without editing, cropping, recoloring, generating replacement art or copying them into the proposal directory. No new illustration was made. The original screen layout remains new; the movement illustrations are existing assets.

| Existing source file | Reused placement | Live labels and text equivalent |
| --- | --- | --- |
| [`scapular-poses.webp`](../../../src/assets/varsity/scapular-poses.webp), 1440 × 960 | Form-guide panel linked from screen 02C’s Practice section, shown beneath the phone examples in `02-next-step.png` | **Relaxed hang / Small shoulder pull**. Rear views with straight elbows; the shoulders produce a small rise. Visible movement name: **Scapular pull-ups**; the workout dose **3 easy reps** is a separate line. |
| [`strict-poses.webp`](../../../src/assets/varsity/strict-poses.webp), 768 × 512 | Gallery screen 03A, clean bodyweight retest preparation; rendered in `03-retest.png` | **Start · straight arms / Finish · chin over bar**. Front views of the same rep, quiet legs. The adjacent cues also require a controlled return. |

The images retain their full 3:2 aspect ratio with `height: auto`; use the available column width up to 324 px in these boards. Never use `object-fit: cover`, hide the hands/feet/bar, or shrink the two-phase art into the former 78 px thumbnail. Keep pose names in live 14 px or larger text below the art and the movement name above or beside the section. The beginner’s full image belongs in the linked guide panel, leaving the workout’s practice and strength doses easy to find; the retest input and primary action retain their own spacing below its art. Scroll instead of crowding the controls. A missing image still leaves the movement name, phase labels, alt description and written cue understandable.

The existing full form-guide destination and return to the same workout/scroll position remain unchanged in the proposed behavior. Future genuinely new movement art should match this set and use original staging; it must not use stick-figure placeholders or duplicate an illustration that already exists. Keep comic marks and halftone inside the artwork, away from paragraphs, inputs and the four outcome choices. The wordmark is the strongest typographic element; the utility surfaces stay calm.

The deliverable folder contains only the written proposal, clickable gallery and seven rendered boards plus four standalone 390 × 844 saved/tips-flow phone images. Browser render scripts and transient layout reports are not deliverables and have been removed.

At 320 px, longer headings wrap naturally and the CTA remains full-width below the content. At 200% text zoom, allow taller pages. No side-by-side binary choices unless both can independently retain a 44 px target and readable label; stacked is the default. Back moves to the prior state and restores its data/scroll position. Sheets trap focus, announce their title, close with Escape and restore focus to the trigger. A keyboard and screen reader can reach every outcome and all evidence links in reading order.

## Flow rules: divergence and return

**Normal:** Workout → tap an outcome → saved summary → Open next workout. A timer or guide is a side trip that returns to the exact pending workout. There is no mandatory start/finish ceremony.

**Changed:** Workout → Changed today → optional category → save → repeat plan. Optional future setup choice returns to a preview and then Workout. It never converts assisted work into clean strict reps.

**Progression:** saved comparable Comfortable → if two qualify, one offer → accept or repeat → Workout. Only an accepted offer changes the future plan. A stale offer cannot overwrite a later outcome, retest or support change.

**Recovery:** Difficult → easier proposal or repeat → reduced workout → two comfortable comparable sessions → restore offer → Workout. Repeated difficulty may branch to a dated lighter week. At any branch, rest and repeat remain valid.

**Plateau:** follow the four-case decision table below. An unchanged test alone does not trigger a plateau message. Repeat stays available; optional help returns to the same workout, and any future dose change requires a preview and explicit acceptance.

**Retest:** Progress/reminder/cap → preparation/input → preview → save result → Workout. Cancel/back preserves the old plan and input draft. Same/higher/lower and structural transitions have different previews. “Later” defers the reminder for one week without a penalty. Declining a retest preserves the ordinary workout.

**History:** Progress → row → event details → same filtered position. V4 backup and restore are in Manage progress.

## What happens when progress seems to stall

The app does not label someone “stuck” just because a clean test is unchanged. It first checks whether ordinary training has improved, whether a particular workout has reached its programmed cap, or whether recovery is the more useful next step. [Board 06](06-plateau.png) shows these decisions; its three phone examples are independent cases.

| Situation | What the trainee sees | What happens next |
| --- | --- | --- |
| **Same clean test, established training progress** | **“Same test. More repeatable work.”** Example: tested max remains 7, but the comparable plan reported complete as planned grew from 6 × 2 to 6 × 3. Show those two plan doses and the clean-completion reports that establish them. | **Continue my workout** keeps 6 × 3. Normal comfortable-session criteria can earn the next step. No plateau prompt. An improved row dose or established assistance step also counts as training progress even if the strict max is still zero. |
| **Same clean test and same comparable plan after enough ordinary sessions** | **“Your test and workout are unchanged.”** Primary **Keep this workout**. One optional **Review what’s holding you back** link. No warning, countdown or automatic alternate program. | Keep/dismiss returns to the same plan. Review opens one optional question and then one cue. It does not create a workout record, actual-rep fields, a new test or a program change. |
| **A particular day reaches its programmed cap** | After two qualifying Comfortable completions at that cap: **“You’ve reached the top of this workout.”** Primary **Repeat workout**; optional **Plan a retest** and **Form and rest tips**. Show the current dose, not a higher invented target. | Repeat preserves this day. Plan a retest opens preparation for a fresh, recovered day; it does not launch an immediate test after the workout. The other day can still progress independently. Example: Day A at max 10 repeats 9/5/5, while Day B follows its own ordinary progression. |
| **Hard sessions, lower retest or active recovery** | The existing easier-dose or recovery message comes first, with a clear preview. No simultaneous plateau review. | Take more recovery, keep the plan or explicitly accept the easier workout. Restoration precedes overload. A lighter week is deliberate reduced work, and 30+ maintenance is a different goal; neither is labelled a plateau. |

### Where it appears—and the actual mobile flow

**The middle screen 06B is a post-retest message.** It appears only after saving an eligible unchanged clean retest. **The cap screen 06C is post-training.** It appears after the second qualifying Comfortable completion at that day’s cap. Both can open the same optional form and recovery help page. Screen 07D offers the same tips inline on the second and each subsequent comparable About right check-in. On-demand **Form and rest tips** from Workout opens that shared page at any time. Repeated Difficult outcomes continue to offer recovery first.

[Board 07: mobile help flow](07-mobile-help.png) shows the actual three-page phone composition, not a wide flow strip. Each screen is also exported at its designed **390 × 844** size:

1. [After-training cap card](07a-after-training.png): **Training check-in saved**. The example is Day A, max 10, with two qualifying Comfortable completions at 9/5/5. **Repeat workout** is primary; **Plan a retest** prepares for a fresh day; **Form and rest tips** opens the shared question page. It does not say or imply a test just happened.
2. [Shared mobile help](07b-shared-help.png): **What tends to end the set?** Four large vertically stacked choices—Grip, Starting the pull, Finishing the rep, Overall fatigue—with short helper text and Back to workout. This is the same page from the retest prompt, the post-training cap, the optional About right invitation in 07D, or an on-demand visit. No response is required and no workout statistics are recorded.
3. [Fatigue cue](07c-fatigue-cue.png): **Take more rest between sets.** Use the plan’s rest guidance as a starting point; take longer when needed, and stop when clean range or pace breaks down. **Back to workout** is primary. **Preview an easier workout** opens the originating day’s existing reduction preview; acceptance remains a separate explicit choice. Selecting Fatigue does not apply a dose change.

Keep the originating day, prescription, pending/saved state and scroll position through the help side trip. Returning from the capped Day A example retains 9/5/5; returning from 06B retains that example’s six doubles; on-demand help retains whatever current plan opened it. The shared pages intentionally avoid hard-coded Day A dose labels so they work across these contexts. Back/edit/dismiss adds no reps, check-in, test result or plan change. Only an explicit acceptance in a later easier-dose preview changes future work.

The added [07D saved screen](07d-saved-tips.png) places the optional smoother-workout invitation below Repeat workout; its independent success-only eligibility is specified in section 03a.

The new phone pages keep ordinary 16 px gutters, 24–32 px group breaks, stacked large controls and live text. They use the existing Varsity Ink colors and typography; no new movement artwork or catalog is needed. The explanatory strip on board 06 is now explicitly labelled as routing, with board 07 as the mobile-screen reference.

### Exactly when the optional prompt appears

The unchanged-retest review is eligible only when **all** of these are true: there is a previous comparable clean test; the new test is unchanged; at least **four comparable, completed ordinary workouts** have been reported since that previous test; the relevant comparable plan has remained unchanged; and there is no established training progress in the interval. The exact **four-session** threshold is a proposed app default refining the [v1.3 plateau intent](../../V1_3_IMPLEMENTATION_PLAN.md#optional-paths-for-a-plateau), not a finding from the transcripts. The cap prompt's **two qualifying Comfortable completions** is also an app default, not a physiological definition of plateau.

“Completed” here requires an explicit as-planned Comfortable or About right report. Changed, Difficult with completion unspecified, lighter-week, optional-technique-only and variation sessions do not count. For A/B, the four eligible ordinary sessions may span the two days, but compare **A only with A and B only with B**; never add unlike session totals together to decide improvement. Established improvement on either day suppresses the broad unchanged-test review. If history cannot establish a comparable baseline and current dose, show the ordinary repeat option rather than claiming no progress.

A higher **completed, comparable** strength dose or an explicitly recorded and subsequently completed assistance/setup progression is training progress. Merely accepting a future offer is not. A support change without enough information to establish progression breaks comparability; it does not prove improvement or a plateau. Never infer exact completed reps from a qualitative outcome—the claim is that the user explicitly reported the displayed prescription complete as planned.

Resolve messages in this order: **recovery need → day-specific cap → unchanged-test review → ordinary continuation**. The cap is a planned limit, not a diagnosis of stalled adaptation. If a cap and unchanged-test review both qualify, show only the cap message. A capped day can coexist with improvement on the other day. A lower retest, active reduction/return path, or lighter week suppresses the plateau prompt; keep the appropriate recovery or restoration flow instead. At 30+ show maintenance, not a plateau or cap-overload prompt.

Show the unchanged-test prompt once for that recorded retest. Show a cap prompt once for that day/prescription in the current test cycle. Choosing Keep/Repeat or dismissing it leaves the plan steady and does not cause the same prompt to reopen after every visit. Another clean test or a new dose/cap context may qualify a new prompt. **Form and rest tips is available at any time**, regardless of counts or dismissal; these rules gate proactive suggestions, not access to help.

### How many increases are available before a limit?

These are counts of accepted dose-change offers **from a fresh baseline**, not session counts, dates or expected rates of improvement. Each offer still requires its ordinary qualifying check-ins and can be declined. Recovery/restoration, setup changes and retests can change the route. Keep this reference in the design specification; do not add counters or this table to the phone screen.

| Fresh tested max | Available dose increases before that step’s limit | What the limit means |
| --- | --- | --- |
| **0–2** | Assisted reps: **6** one-rep offers from 2 × 5 to 2 × 8. Rows: **8** one-rep offers from 2 × 6 to 2 × 10, **per setup**. | Then optionally use slightly less help or a harder row setup and return to its entry dose. There is no single overall beginner cap here. |
| **3–4** | **3** strict-rep offers: at max 3, 1/1/1 → 2/2/2; at max 4, 2/2/2 → 3/3/3. | Assisted work can continue progressing; a strict-work limit is not a limit on every movement. |
| **5–6** | **10** offers from 4 × 2 to 8 × 3. | Two offers add doubles, six convert doubles to triples one at a time, then two add sets of three. |
| **7–9** | **8** offers from 6 × 2 to 8 × 3. | Six convert doubles to triples individually, then two add sets of three. |
| **10–29** | Day A: **2–6** offers; Day B: **3–9**, depending on tested max. At max 10: **2** for A and **3** for B. | A adds one rep at a time to the first set; B builds the sixth set one rep at a time. Caps and offers are day-specific. |
| **30+** | **No new increase** at the maintenance baseline. | Returning after an accepted reduction is restoration, handled separately. |

The app’s **8 × 3 (24-rep) ceiling** at 5–9 is a proposed product choice. Sources **08/09 describe a progression through 10 × 3 (30 total session reps)**; the transcript example and the app ceiling must not be presented as the same prescription. Neither session total establishes a clean consecutive max.

### One optional question, one useful cue, then back

The review page asks **“What tends to end the set?”** with four full-width choices and **Back to workout**. No answer is required. Do not call the answer a diagnosis, log it as workout performance, or change the plan because the person selected it.

| Choice | Open one relevant existing cue | Return / optional action |
| --- | --- | --- |
| **Grip** | Existing grip/hang setup guidance: use a secure bar and a comfortable grip; stop when the grip cannot stay secure. | **Back to my workout**. No added hang-volume challenge. |
| **Starting the pull** | Existing scapular-start guide: keep elbows straight and gently draw shoulders away from the ears; use support if needed. | **Back to my workout**. If replacing an existing beginner drill is appropriate, preview the replacement; do not stack extra drills automatically. |
| **Finishing the rep** | Existing supported full-range/top-position cue: use familiar foot or band support to reach the chin-over-bar position without craning, then lower under control. | **Back to my workout** keeps the plan. This is form guidance, not permission to count assisted reps as strict. If assistance changes today's strict work, save Changed (or Difficult if difficulty caused the stop); do not award full strict completion. No mandatory added sets. |
| **Overall fatigue** | One recovery cue: **“Take longer between sets. Start the next set when you can keep the same clean range and pace.”** Offer **Preview an easier workout** as a secondary action. | Back keeps the plan. Preview names the actual current day and its existing bounded reduction. **Use this easier workout** explicitly applies that future dose; cancel returns unchanged. More recovery is a valid choice. |

Example: a tested max of 7 with established 6 × 3 is acknowledged as progress over 6 × 2. Someone genuinely unchanged can choose Finishing for one supported form cue, or Fatigue for longer rest and an optional easier-dose preview. Neither route creates a weighted/EMOM menu, load field, max-effort challenge or manual logging form. A future test still uses consecutive unassisted bodyweight reps. Pain ends the movement and routes away from progression; the interface does not diagnose the cause.

### Plateau acceptance boundary

- Same test + established training progress: acknowledge the saved improvement and continue normally; accepted-but-uncompleted work is excluded.
- Same test + fewer than four eligible ordinary reports, or missing comparable history: do not call it a plateau.
- Same test + four eligible ordinary reports + unchanged comparable plan + no established progress: one optional review, with Keep primary and no automatic change.
- Two qualifying Comfortable completions at a day's cap: repeat/retest/help for that day; other-day progression remains independent.
- Lower result, difficult sessions, active recovery, lighter week or maintenance: their own appropriate guidance takes precedence; no stacked plateau prompt.
- Every help branch returns to the same workout. A selected cue, ignored prompt or dismissed page does not alter dose, support, tested max, history or comfortable streak. A change from an easier-dose preview still requires explicit acceptance.

## Evidence and attribution

The source of truth is [Training evidence](../../TRAINING_EVIDENCE.md). The original fourteen coaching transcripts supply the agreement counts. Sources 08/09 share closely matching progression examples, and 05/14 have closely matching shoulder mechanics. Five additional transcripts inform the separate assessment of weighted pull-ups.

| Presentation decision | Support | What remains an app choice |
| --- | --- | --- |
| Beginner rows, controlled lowering, active shoulder start | Respectively 9, 8 and 7 transcripts somewhere in the first-five range | Exact 0–2 / 3–4 split, drill amounts, support-step rules |
| 5–9 short clean sets with reserve | 01, 08, 09; 08/09 share the doubles-to-triples example | 4 × 2 entry at 5–6; 6 × 2 at 7–9; two comfortable check-ins; eight-triples cap |
| Longer-set and shorter-set days | 06 and 12 share these purposes; only 12 provides the specific two-day split | App percentages, rounding, caps, sixth-set increment, extension through 29 |
| Technique/recovery before changing methods | Full range, support and recovery recur with different prescriptions | Exact offer timing, seven-day lighter period and reversible recovery state |
| Four-week optional retest | Timing varies: monthly, after a progression, 4–8 weeks, and other examples | 28-day reminder and one-week deferral |
| Strict test separated from all training totals | Comparable rep standard is supported; 04 also includes looser practice | Consistent app definition and strict-only milestone tracking |
| Maintenance at 30+ | Sources describe reaching/exceeding 30, not a tested maintenance prescription | All maintenance doses and ceilings |

The [weighted pull-up review](../../TRAINING_EVIDENCE.md#what-the-sources-support-for-weighted-pull-ups) supports mentioning added load in Learn as an optional strength method. Keep automatic progression, plateau help and retesting focused on clean bodyweight reps. If a future version explores a weighted option for people already doing supervised weighted training, keep a bodyweight day, save the choice against one named training day, and make **Switch back to bodyweight** easy to find. Restore that day’s bodyweight prescription when switching back. Keep weighted check-ins separate from bodyweight progression and use the same unweighted retest. The sources leave the entry threshold, load and rep target open for this app’s goal.

The “Why this plan?” pattern should say: **“Short clean sets recur in these coaching guides. This app chooses the exact starting dose and when to offer a change.”** Link to the relevant section. Do not put “proven,” “optimal,” “guaranteed,” “best for everyone” or transcript vote counts on workout cards. Nothing here promises a particular max in a fixed number of weeks.

## Approval and implementation boundary

This proposal introduces two substantive revisions for review: replacing optional numeric workout-result editing with qualitative modification reports, and retiring active loaded/EMOM modes. It otherwise preserves v1.3's ordinary bodyweight training logic, test standard, recovery and persistence guarantees. The existing v1.3 document is not overwritten. No application files, migrations, tests or deployment are part of this design delivery.

The implementation plan defines the v4 snapshot, qualitative outcome, explicit as-planned confirmation and optional modification category. Carryover uses explicitly reported comparable completions. Older saves stay in storage until the user confirms the clear on the existing unreadable-save screen. Session-only fallback, stale-tab guards, duplicate event/workout IDs, recovery targets and v4 backup restore still apply.

## Acceptance criteria for later implementation

- At 390 × 844 the ordinary max-7 workout exposes goal, tested max, six doubles, rest, quality cue and the four direct check-in choices without a dense settings form. At 320 px and 200% text zoom, text wraps and the page scrolls; nothing collides or disappears behind a CTA.
- Comfortable and About right explicitly confirm “As planned”; Difficult and Modified do not. No choice silently fills literal actual-rep fields. One-tap ordinary feedback is still available without starting a timer, opening a manual logger or submitting a second completion form.
- The first About right report stays ordinary. The second, third and each subsequent comparable About right save shows the inline tips invitation, including after an earlier visit to tips. Reopening the saved check-in retains the link without creating a new prompt. A different same-day outcome, changed prescription or setup, or new test cycle resets the streak. Lighter weeks, active recovery and higher-priority prompts take precedence. The plan and schedule follow their usual rules.
- Two qualifying Comfortable reports offer one change. About right preserves repeatability without earning an increase. Modified, altered support, lighter sessions and optional max-1 singles do not earn an ordinary increase. The offered plan and its old/new totals agree everywhere.
- A difficult report supersedes an increase; an accepted reduction preserves its return target. Restoration happens before overload. Maintenance restores toward its baseline and does not progress above its app ceiling. Each offer is explicit, declineable, idempotent and stale-safe.
- Retest preview correctly distinguishes equal/higher/lower and structure changes, including 2→3, 4→5, 9→10 and 29→30. Established 6 × 3 carries through 6→7; accepted-but-uncompleted work does not masquerade as established. Recovery/lighter-week status survives compatible retests. A valid 31 remains 31.
- Workout shows the bodyweight prescription and optional rest timer. The unreadable-save screen requires confirmation before clearing data.
- History contains one row per saved event, distinguishes the plan from the qualitative report, and retains the original target in details. Undo removes only the specific eligible outcome and its derived effects. Repeat submission and reopened pages cannot duplicate a session.
- Retest input has a persistent accessible label, a 24 px break before the CTA and a separate preview page. Invalid input is explained; zero is valid; blank is not zero. Back/edit/cancel do not prematurely change the plan.
- Tab order, visible focus, contrast, 44+ px targets, reduced motion, screen-reader announcements and blocked-image behavior work. Color and artwork never carry the only instruction. Check the actual 320 px and 390 px layouts, not only DOM assertions.
- The PRD/evidence app-mapping and v1.3 successor plan are updated only when the behavior is approved and implemented. Software tests establish delivery of the chosen rules, not proof that the training dose is clinically or universally effective.
