# Pull Maxxing v1.1 · Watercolor field guide

The reference has three qualities worth carrying into the gym: the expanse of unpainted cream paper, the ochre coat that catches the eye first, and the few dark pencil marks that make a hand or an expression readable. Give the workout the same clarity. At a tested max of 7, the eye should land on **4 sets of 3**, find **Rest 2–3 minutes** directly beneath it, and pick out the **10-rep milestone** in the same glance.

These are the visual specifications and original artwork for the v1.1 implementation. The two boards use the actual WebP illustrations and typeface. Each frame represents a 390 × 844 CSS pixel viewport. The [execution plan](V1_1_PLAN.md) supplies the complete copy, behavior, component contracts, and release checks.

## First visit and Training

![Two phone designs. A person in ochre stands beneath an outdoor bar on the first visit. The workout beside it shows a 10-rep milestone, four sets of three, rest time, three brief cues, and the timer.](creative/v1.1/training.png)

- **First visit.** Let the outdoor bar and the person looking up occupy the right of the cover. Place the headline in the open paper at left. At enlarged text sizes move it above the picture in normal flow. Put the max input, its help, and the primary action together below. On wide screens the cover and form can sit side by side.
- **Training.** Start return visits at the prescription. Give the next milestone one linen wash with a sienna rule. Show the exact warm-up line, exercise, large target, and rest in reading order. Put all brief reminders together beneath a fine rule, then the underlined **View form** action and inline timer. The workout is a text-only surface. Make a sequence like **7 / 5 / 5** as easy to read as **4 sets of 3**.
- **Timer, check-in, and offers.** Keep tabular digits and stable positions for the timer controls. Give all three feedback choices the same ink and border weight. After saving, show the dated result as an entry on paper. Put a proposed prescription on a linen inset with the affected training day. Use the rust ink and explicit words for pain guidance, validation, and destructive confirmation. Keep a storage-recovery message and its actions readable on a solid surface.
- **Navigation.** Use the title-case serif wordmark and three text tabs. Indicate the current tab with a 3 px sienna underline and its programmatic current state. Apply the same selected treatment, with a linen fill, to Day A/B and movement controls. Keep the assistance selector native.

## Form guide and Progress

![Two phone designs. The strict guide pairs the hanging and raised positions and starts the shoulder cue. Progress shows the retest controls above an expanded preparation guide with a watercolor recovery scene.](creative/v1.1/guides.png)

- **Form guide.** Show the exercise and selected equipment, then setup, the paired illustration, and live **Start** and **Finish** labels. Give each cue a section bounded by whitespace or a fine rule. Use the reminder as its heading, followed by the full instruction, its picture, and the one-sentence explanation. Allow the existing safety cue to close the guide. The optional bar cue always carries the word **Optional**, including on Training.
- **Progress.** Set the tested number large, with its unit and next milestone nearby. Keep the retest field, submit button, and any deferral above **How to prepare**. The board shows the disclosure open. It starts closed in the app. Inside, put the three stage headings, guidance, and drawings in time order. Use quiet ruled rows for workout history and an ordinary sentence for an empty history.
- **Scale.** Use a 16 px phone gutter, 16 px card padding, 8 px for closely related items, and 24 px between tasks. Use 6–8 px corners, flat surfaces, and a 1 px rule. Above 760 px, let the first visit use two columns. Keep workout and guide reading order in one column, capped around 760 px, with prose at 60–65 characters per line. Cap single cue plates at 520 CSS px and allow the orientation pair up to 680 px. Preserve every image’s intrinsic proportions.

## Pigments and type

These sRGB tokens translate the reference into flat interface colors. Keep paper texture inside the paintings. Solid paper under copy gives the faint stone washes and dark pencil lines room to breathe.

| Token | Color | Use |
|---|---|---|
| Paper | `#F6F0E5` | Page, browser theme color, open space |
| Leaf | `#FFFAF0` | Forms, exercise surfaces, and text on sienna buttons |
| Linen | `#EBDFCC` | Milestone wash, pressed and selected controls, neutral notices |
| Ink | `#302922` | Main type, numbers, pressed button fill |
| Graphite | `#655A4B` | Secondary copy, captions, dates and units |
| Burnt sienna | `#794827` | Prescription, primary action fill, links, focus and selected rules |
| Camel ochre | `#BD8A54` | Garments, pigment edges and ornamental marks |
| Stone | `#CFC1AE` | Decorative dividing rules |
| Pencil | `#857562` | Input and button boundaries |
| Burnt umber | `#844333` | Error text, danger action, and pain guidance |

On Paper, Ink measures **12.63:1**, Graphite **5.94:1**, and Burnt sienna **6.69:1**. Leaf on a sienna button measures **7.29:1**. Pencil against the darkest light surface, Linen, measures **3.38:1**. Keep small text in Ink, Graphite, sienna, or umber. Use a 3 px sienna focus outline with a 3 px paper gap. Pair selected, error, due, and saved states with words or a distinct shape. Honor forced colors and reduced motion.

Use **Spectral Semibold**, upright, for the wordmark (26 px), page headings (34–40 px), section titles (24–28 px), and cue headings (20–22 px). Use the bundled Latin WOFF2 with `font-display: swap` and Georgia, serif fallback. Use the system sans for 16–18 px instructions at 1.45–1.55 line height, 14 px supporting labels, and 36–48 px bold prescriptions. Use tabular numerals for sets, max, and the timer. Prefer sentence case. On 320 px screens and at 200% text, wrap headings, tabs, targets, and actions. Keep touch targets at least 44 × 44 px. [Font](../src/assets/spectral-semibold-latin.woff2) · [License](../src/assets/spectral-OFL.txt)

## Illustration library

![Watercolor plates for the five exercises, followed by the recovery, warm-up, and clean-set illustrations. Each file is linked in the table below.](creative/v1.1/illustrations.webp)

Each guide has four separate files in reading order. The darker contour identifies the bar, moving joint, or stable contact. The transparent washes describe clothes and posture. The wide view shows the body relative to the equipment. The close view gives one small action enough room to read on a phone. Keep arrows confined to the shoulder and imagined bar-effort drawings. Render cue names, optional labels, and timings as live text.

The descriptions below are ready to use as image alternatives. Import each file directly through Vite. Render the hero at its natural 1200 × 800 aspect. All instructional plates are 768 px wide and 512 px high except band poses (478), band control (546), band bar (326), recovery (470), and clean set (554). Set intrinsic dimensions and use automatic CSS height. Use the whole plate with no crop or dark overlay. The cover can use empty alt beside its live headline.

| Placement | File and image description |
|---|---|
| First visit | A person stands beneath an outdoor bar looking up, with two birds above the bar. [Cover](../src/assets/first-visit.webp) |
| Strict · orientation | Straight-arm hang and chin-over-bar finish side by side, feet hanging quietly. [Pose pair](../src/assets/coaching/strict-poses.webp) |
| Strict · set shoulders | Two rear views with long arms. Downward marks beside the second pair of shoulders show the small movement away from the ears. [Shoulders](../src/assets/coaching/strict-shoulders.webp) |
| Strict · control | Side view at the top, elbows down and legs hanging beneath the body. [Rep control](../src/assets/coaching/strict-control.webp) |
| Strict · optional bar | Two overhand grips stay fixed. Curved marks outside the hands show the imagined downward effort on the straight bar. [Grip](../src/assets/coaching/strict-bar.webp) |
| Foot · orientation | The bar and stable step stay at the same height as the athlete rises from straight arms to the top. [Pose pair](../src/assets/coaching/foot-poses.webp) |
| Foot · set up | Close view of a shoe flat on the broad top of a wooden step. [Support](../src/assets/coaching/foot-support.webp) |
| Foot · move smoothly | The supported shoe stays planted as the elbows bend and the chin clears the bar. [Rep control](../src/assets/coaching/foot-control.webp) |
| Foot · optional bar | Rear view of the supported foot on the step and two arrows beside the hands on a straight bar. [Grip with step](../src/assets/coaching/foot-bar.webp) |
| Band · orientation | Start and finish with the loop attached between the hands and running underneath the same foot. [Pose pair](../src/assets/coaching/band-poses.webp) |
| Band · set up | A full hanging figure between close-ups of the loop hitched to the bar and the flat band under the sole. [Anchor and shoe](../src/assets/coaching/band-support.webp) |
| Band · control | The chin clears the bar while legs stay quiet and the band continues to support the foot. [Rep control](../src/assets/coaching/band-control.webp) |
| Band · optional bar | An anchored band between two fixed grips. Curved arrows show the imagined effort at the hands. [Grip with band](../src/assets/coaching/band-bar.webp) |
| Machine · orientation | Straight-arm and bent-elbow positions on the machine, knees traveling with the pad. [Pose pair](../src/assets/coaching/machine-poses.webp) |
| Machine · set up | Side view of bent knees resting on the pad, feet trailing behind. [Knee support](../src/assets/coaching/machine-support.webp) |
| Machine · pull | Elbows drawn down beside the ribs as the athlete grips the machine handles. [Pull](../src/assets/coaching/machine-pull.webp) |
| Machine · lower | At the lower position both arms reach straight to the handles and both knees stay on the pad. [Lower](../src/assets/coaching/machine-lower.webp) |
| Row · orientation | Two side views under a low rack bar, from straight arms to chest at the bar, heels planted. [Pose pair](../src/assets/coaching/row-poses.webp) |
| Row · set up | Hands hold the low bar in its rack and heels meet the floor ahead of the body. [Rack and heels](../src/assets/coaching/row-support.webp) |
| Row · pull | Bent elbows bring the chest to the low bar, with shoulders, hips, and heels aligned. [Pull](../src/assets/coaching/row-pull.webp) |
| Row · lower | The body lowers under the bar until the arms are straight, heels still touching the floor. [Lower](../src/assets/coaching/row-lower.webp) |
| Retest · about two days before | Training shoes rest beside a closed notebook and a bench. [Recovery](../src/assets/retest/recovery.webp) |
| Retest · on test day | An athlete lifts one knee during an easy standing warm-up. [Warm-up](../src/assets/retest/warm-up.webp) |
| Retest · one clean set | An overhand pull-up at the top, chin above the bar and legs still. [Clean rep](../src/assets/retest/clean-set.webp) |

## Visual acceptance

1. At 390 × 844, enter 7 and read the milestone, prescription, and rest without scrolling. Confirm the timer stays beside its prescription and a returning user goes directly to Training.
2. Open each guide from its workout card. At 320 CSS px, distinguish the hanging and raised positions, the shoe on the step, the band anchor and sole, the moving knee pad, and the row’s heel contact. Check the shoulder arrows and the optional bar arrows at actual phone size.
3. Use the keyboard to open a guide and the retest disclosure. Verify heading focus, a visible focus ring on every surface, and the retest input above the open guide. At 200% text, allow normal scrolling and reflow without clipping or horizontal scrolling.
4. Block images and verify the setup, complete cue instructions, optional status, and retest sequence remain readable. Inspect the production build under the Pages subpath for missing images, distorted aspect ratios, and retired v1 color literals, including native form controls and the browser theme color.
