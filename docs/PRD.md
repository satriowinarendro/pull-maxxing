# Pull-up milestone coach · Product requirements for v1

For v1.1, use the [coaching and retest requirements](V1_1_PLAN.md) and [watercolor creative direction](V1_1_CREATIVE_DIRECTION.md). They extend the v1 behavior below with text reminders on Training and illustrated coaching in the full guide.

See the [illustrated creative direction](CREATIVE_DIRECTION.md) for screen layouts, form illustration guidance, and visual acceptance checks. The [implementation plan](IMPLEMENTATION_PLAN.md) tracks delivery and verification.

## Product promise

Enter your current clean pull-up max and get a workout you can glance at between sets. The first screen shows your next milestone, today’s exercises, and how long to rest. Your max is the only required setup input.

**Warm up before each workout:** Move gently for 5–10 minutes, then suggest one brief, easy pulling set based on the tested max and the active movement. Keep the practice set optional when it feels hard or the setup is unavailable, and rest until ready before working sets. Use separate preparation for a max retest.

For someone who enters **7**, the workout beneath the reminder reads:

> **Next milestone · 10 clean pull-ups**  
> **Today · 6 sets of 2 · 12 total reps**  
> Rest 2–3 minutes between sets. Take longer if you need it to repeat a clean set.  
> *Bring your chin above the bar without kicking.*  
> **Start rest timer** · **View form**

## The gym experience

- **First visit.** Ask “How many clean pull-ups can you do in one set?” Accept whole numbers starting at 0. Offer “What counts?” and “I haven’t tested” beside the input. Someone working toward their first rep can choose 0 immediately.
- **Workout view.** Show exercises in order with large rep numbers, rest guidance, and one illustrated form cue per movement. Display mixed sets as **7 / 5 / 5** so users can read the prescription at the bar. Keep equipment setup and extra cues one tap away.
- **Form guide.** Pair a start-and-finish illustration with a short description. For strict reps, show an overhand grip, straight elbows at the start, chin above the bar, and a controlled return without swinging. For assisted reps, let the user choose a stable foot support, band, or machine and see the matching setup.
- **Rest and check-in.** Offer an optional two-minute timer with controls to add time, restart, or dismiss it. Keep the workout visible while it runs. After training, offer one optional check-in: **Comfortable**, **About right**, or **Too hard**. “Comfortable” means finishing the prescribed work with good form and roughly two clean reps left.
- **Return visit.** Open directly to the saved workout. Show the last check-in and any pending suggestion. For alternating workouts, advance to the other day after a completed check-in. Include a day switch for users who trained without logging. Opening the page or using the timer never counts as completing a workout.

## Program and progression

Recommend two nonconsecutive training days per week, with pull-ups early in the session after warming up. For people new to pulling with a max below 5, suggest starting with one session and adding a second on a nonconsecutive day when they feel recovered. Use milestones as rep targets without predicting a completion date. [Training references and rationale](TRAINING_EVIDENCE.md)

| Current clean max | Next milestone | Starting workout |
|---|---:|---|
| 0–2 | 3 | Choose foot-supported negatives (2 sets of 2) or easy rows (2 sets of 4). Use support or a more upright row angle to keep the movement smooth. |
| 3–4 | 5 | At a max of 3, do 3 strict singles. At 4, try 3 sets of 2 if smooth. Follow with 2 sets of 5–8 assisted reps. |
| 5–6 | 7 | Start with 6 sets of 2. Turn one double at a time into a triple, then add a seventh and eighth set of 3. |
| 7–9 | 10 | Start with 6 sets of 2. Turn one double at a time into a triple, then add a seventh and eighth set of 3. |
| 10–14 | 15 | Alternate a longer-set day and an easy-volume day. At 10, show **7 / 5 / 5** and **5 sets of 3**. |
| 15–19 | 20 | Keep the two-day structure. At 15, show **11 / 8 / 8** and **5 sets of 5**. |
| 20–24 | 25 | Keep the two-day structure. At 20, show **14 / 10 / 10** and **5 sets of 6**. |
| 25–29 | 30 | Continue Day A and Day B. At 25, start with **18 / 13 / 13** on Day A and **5 sets of 8** on Day B. |
| 30+ | 30 reached | Keep workouts and history available. Base maintenance sessions on a max of 30, with **21 / 15 / 15** on Day A and **5 sets of 9** on Day B. |

- **Starting numbers.** At max 5–9, begin with six doubles. From max 10–29, use 70% / 50% / 50% of max on Day A and five sets at 30% on Day B, rounding halves up. Day A's first set has a 90% ceiling below the tested max; Day B can add a sixth set. Use 3–5 minutes of rest on Day A and 2–3 minutes on Day B. At 30+, maintain Day A at **21 / 15 / 15** and Day B at **5 sets of 9**.
- **Progression.** After two comfortable check-ins at the same comparable prescription, suggest one change and let the user accept it or repeat the workout. Changing the selected assistance method or setup in Learn preserves that Comfortable count while the app’s tracked assistance level stays the same; a changed rep prescription or accepted assistance-level change resets it. At max 5–9, the first earned increase is **3 / 2 / 2 / 2 / 2 / 2**. At 3, strict singles progress one rep at a time to **2 / 2 / 2**; keep them smooth and continue to assisted work if a strict rep stops being smooth. Use enough support to make assisted sets repeatable. Progress supported negatives with slightly less foot pressure only after descents stay smooth, and use more support if control fades. For assisted work and rows, progress through each set target before suggesting a repeatable safe setup change. Track Day A and Day B separately. At caps, keep repeating the workout or record a retest.
- **Difficult sessions.** “About right” repeats the workout. “Too hard” clears the comfortable-session count and offers fewer reps or more assistance. After two difficult sessions in a row, suggest a lighter week with fewer sets. Cue users to end a set when their range shortens or they need to kick, and to stop if a movement causes pain.
- **Retesting.** Offer a retest after four weeks and allow deferral. Use the same rep standard on a fresh day after warming up. A changed max selects the corresponding plan. An unchanged max preserves workout progression, including gains in assisted reps. Only a new test result changes the recorded max.

## v1.2 additions

- **Beginner technique practice.** For clean maxes 0–4, show three easy scapular pulls before strength work. At 0–2, add two controlled negatives with foot support. If those are hard to control, practice the lowering on the first two assisted reps; during a lighter week, show only that assisted-rep option. Technique practice does not count as a workout check-in or change prescriptions.
- **Expanded form guides.** Add illustrated scapular pull-up and negative pull-up guides, preserve the three programmed movement keys, and use the selected support method only in the assisted guide.
- **Dated progress history.** Keep workout entries with their milestone target, add idempotent max-retest entries with crossed milestones, and let users filter all entries or retests.
- **Local backups and reset.** Export the complete v3 progress snapshot and restore a validated v3 JSON backup after preview. A restore explicitly replaces the current save and rechecks it for changes before writing. Allow an explicit, warned clear of valid progress; protect a newer save from another tab. Older or damaged saves remain clearable from the recovery screen.
- **Training variations.** Keep the bodyweight plan available and offer assisted finishes, coached light loading for users with prior practice, or timed short sets as optional paths. Show the prescribed dose and any logged actual reps, elapsed seconds, skipped sets, and load separately in History and backup previews.
- **Varsity Ink presentation.** Use the supplied local Bevan fonts and illustrations with the cobalt, warm-white, and yellow palette in [the approved mockups](creative/v1.2/).

## Release boundaries and acceptance

Build v1 as a mobile-first **React and TypeScript web app**. Save the max, prescriptions, accepted changes, and dated check-ins in local storage. The app may require an internet connection. Accounts, sync, offline support, and a native app are outside v1. Keep exercise content and workout rules reusable for a future app.

The release is ready when:

- A user opening a workout sees the warm-up reminder before the first exercise and can immediately read their sets and reps without dismissing anything.
- A user entering **0** can identify their first exercise, choose an assistance method, and see how to set it up. A user entering **7** can identify **6 sets of 2**, **12 total reps**, **2–3 minutes of rest**, and the **10-rep milestone** without scrolling through coaching text.
- Two comfortable check-ins produce one optional progression. Accepting it survives a refresh. Declining it preserves the current workout. Both choices preserve the tested max.
- Inputs at **9/10**, **14/15**, **19/20**, **24/25**, and **29/30** produce the intended workouts and milestones. Refreshing the page preserves the current training day. V3 backup restore keeps the workout and history; clear progress requires a clear warning and cannot remove a newer cross-tab save.
- In a phone usability check, a first-time user can answer **“What do I do now, how long do I rest, and what counts as a good rep?”** using the workout screen and its form guide.
