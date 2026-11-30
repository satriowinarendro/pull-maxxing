# Pull Maxxing · Creative direction

These boards document the released v1.0.0 design. For the whole-app watercolor redesign, use the [v1.1 creative direction and artwork](V1_1_CREATIVE_DIRECTION.md).

A person walks up to the bar with a tested max of 7. They should be able to set their phone down knowing three things: their next milestone is 10, today is four sets of three, and they can rest two to three minutes between sets. Let that moment guide the layout.

The [product requirements](PRD.md) define the training behavior. The [implementation plan and handoff](IMPLEMENTATION_PLAN.md) identify what exists, what needs work, and how to test it. The boards below are **screen mockups for implementation and review**. Their example numbers are real program examples. A successful build and device review are still required.

## Visual language

| Decision | Direction | Use in the gym |
|---|---|---|
| Color | Use near-black green `#10130F` for the page, `#1C201A` for surfaces, warm white `#F1F3E9` for text, and `#BCC3B5` for secondary instructions. Reserve lime `#C3F96C` for the current target, selected state, or primary action. | A large **4 sets of 3** should catch the eye before the controls do. Keep all three feedback choices neutral so “Too hard” feels equally valid. |
| Type | Use Barlow Condensed Bold Italic for the wordmark and short display headings. Set coaching copy in an upright system sans at 16–18 px with roughly 1.45 line height. Use tabular digits for the timer and set targets. | Numbers stay stable while counting down. Always pair a number with its unit or label, such as “tested max”, “sets”, or “reps”. |
| Space | Start with a 16 px phone gutter, 16–20 px card padding, and 8 px between a label and its value. Separate distinct tasks by about 24 px. Use a restrained border and a 10–12 px corner radius. | The warm-up line belongs to the first exercise. The check-in belongs after the workout. Whitespace should make both relationships apparent. |
| Imagery | Use the subdued gym photograph on the first visit. Give the text a quiet dark area and keep the bar, hands, and upper body legible in the crop. On return visits, give that space to the workout. | The photograph sets the scene once. Movement diagrams explain how to do a rep on every visit. |
| Voice | Use direct, specific phrases such as “Rest 2–3 minutes”, “Try it”, and “Repeat current workout”. Treat zero as an ordinary starting value. | Loading, resting longer, repeating a workout, and reporting difficulty all get calm, factual language. |

Use the Training, Progress, and Form guide navigation consistently. Use a text label and a visible selected state for the current destination. The user should be able to return to Training with one action.

## First visit, workout, and form

![Three phone mockups. A baseline of 7 previews a 10-rep milestone. The workout shows four sets of three and two to three minutes of rest. The assisted form guide shows a fixed support in the start and finish positions.](creative/training-flow.png)

1. **Baseline.** Keep the single max field, its label, and “Build my workout” together. Direct typing and stepper controls should both work. Put “What counts?” and “I haven’t tested” beside the field, with their explanations collapsed. The milestone preview reacts to the entry. A preview becomes a saved baseline only on submission.
2. **Workout.** Lead with today’s session and the next milestone. Place the PRD’s exact warm-up reminder immediately before the first exercise. Inside the exercise card, order the information as exercise name, actual set targets, rest, then one cue with a small illustration. “View form” expands the guide in place. For a max of 10, label the active day and show **7 / 5 / 5** on Day A or **5 sets of 3** on Day B. Keep specific assisted targets such as **6 / 5** visible as they progress.
3. **Form.** Show two poses at the same scale and camera angle with labels “Start” and “Finish”. Keep fixed equipment in the same position in both panels. Use a heavier stroke for the body, a quieter stroke for equipment, and a lime accent for the relevant contact point. On foot-assisted reps, show the foot meeting the step in both poses. For a band, show the anchor and support point. For a machine, show the handles and supported knees. For rows, show the rack, bar, and contact with the floor. Pair the drawing with a short setup instruction and a movement cue that still make sense with images disabled. Changing assistance updates both together.

## Rest, feedback, and return visits

![Three phone mockups. A timer reads 1:15 with the current sets visible. A check-in offers a change from four triples to 4/3/3/3. Progress separates the tested max, retest controls and dated workout history.](creative/return-flow.png)

| State | What the person sees and does |
|---|---|
| **Resting** | Expand the timer inline alongside the prescription. Start at **2:00**. Keep **+30 seconds**, **Restart**, and **Dismiss** in a stable position. At zero, show “Rest complete”, announce it once, and let the user decide when to move on. |
| **Checking in** | After the last exercise, show the three feedback choices and one sentence explaining “Comfortable”. Once saved, replace the controls for that session with a dated confirmation. The center sketch shows the feedback choices and a resulting offer together to explain their relationship. |
| **Considering an increase** | Identify the affected day. Give the proposed sequence its own line and label both actions. With a tested max of 7, display **4 / 3 / 3 / 3** and leave “Tested max 7” visible. A lighter-week suggestion should give its duration and show which sets change. |
| **Reviewing progress** | Put the recorded max beside its label. Below it, show dated work sets and feedback. A user who still has a max of 0 can see that assisted sets went from 5 / 5 to 6 / 5. Offer the four-week retest and one-week deferral here or as a quiet prompt on Training. |
| **Other return states** | With no history, explain when the first entry will appear. At 25+, recognize the supported milestone and retain access to previous entries. If saving fails, tell the user the workout is available for this visit. Before clearing unreadable data, offer retry and require explicit confirmation. |

## Responsive and accessible behavior

On a phone, use one reading column. Keep the first exercise, its target, and its rest duration close enough to read together. Allow longer instructions to wrap, and move actions onto separate rows when text is enlarged. On a wide screen, baseline and milestone can sit side by side. In training, keep exercises and their rest cues in the main column. A secondary column can hold the milestone or recent progress. Preserve the same reading order for keyboard and screen-reader users.

Aim for 44 × 44 CSS pixel touch targets, clear keyboard focus, at least 4.5:1 contrast for ordinary text, and visible labels for icon controls. Pair accent color with text or shape. Use plain-text descriptions for each movement and keep the live timer quiet between start and completion. Tab changes, expanding a guide, and starting a timer must leave the active training day intact.

## Design review at handoff

- At **390 × 844**, give someone the max-7 workout for five seconds. Ask for the next milestone, today’s sets, and the rest time. If any answer needs coaching, revise the first exercise card.
- At **320 CSS pixels** and with enlarged text, check that rep sequences wrap readably, all timer controls remain reachable, and a feedback choice can be selected without horizontal scrolling.
- Enter **0**, open the assisted guide, and switch between foot support, band, and machine. The selected method, illustration, and text must agree.
- Enter **10**, switch days, then open and dismiss the timer. The prescription must remain visible and the history count must stay unchanged until a check-in.
- Review the illustrated states with **web-design-guidelines**. Use **vercel-composition-patterns** for shared exercise and guide structure and **vercel-react-best-practices** to keep timer updates local. The [implementation plan](IMPLEMENTATION_PLAN.md) assigns the verification work.
