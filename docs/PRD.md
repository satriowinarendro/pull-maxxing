# Pull-up milestone coach · Product requirements for v1

For v1.1, use the [coaching and retest requirements](V1_1_PLAN.md) and [watercolor creative direction](V1_1_CREATIVE_DIRECTION.md). They extend the v1 behavior below with text reminders on Training and illustrated coaching in the full guide.

See the [illustrated creative direction](CREATIVE_DIRECTION.md) for screen layouts, form illustration guidance, and visual acceptance checks. The [implementation plan](IMPLEMENTATION_PLAN.md) tracks delivery and verification.

## Product promise

Enter your current clean pull-up max and get a workout you can glance at between sets. The first screen shows your next milestone, today’s exercises, and how long to rest. Your max is the only required setup input.

**Show one quiet warm-up reminder directly above the first exercise every workout:** “Take a moment to warm up before your first set. It helps prepare your body for exercise and may reduce your risk of injury.” Keep it on the workout screen as a short line of text, with no pop-up, checklist, or required tap.

For someone who enters **7**, the workout beneath the reminder reads:

> **Next milestone · 10 clean pull-ups**  
> **Today · 4 sets of 3**  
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

Recommend two nonconsecutive training days per week, with pull-ups early in the session after warming up. Use milestones as rep targets without predicting a completion date.

| Current clean max | Next milestone | Starting workout |
|---|---:|---|
| 0 | 1 | 2 sets of 5–8 assisted pull-ups, then 2 sets of 6–10 inverted rows. Use enough help to control the full movement. |
| 1–2 | 3 | Use the same assisted workout. At a max of 2, offer 1–2 optional strict singles before assisted work if the first rep feels smooth. |
| 3–4 | 5 | At a max of 3, do 3 strict singles. At 4, try 3 sets of 2 if smooth. Follow with 2 sets of 5–8 assisted reps. |
| 5–6 | 7 | Start with 4 sets of 2. Build to 5, then 6 sets of 2 before turning one double at a time into a triple. |
| 7–9 | 10 | Start with 4 sets of 3. Add one rep to one set at a time until all four sets reach 4. |
| 10–14 | 15 | Alternate a longer-set day and an easy-volume day. At 10, show **7 / 5 / 5** and **5 sets of 3**. |
| 15–19 | 20 | Keep the two-day structure. At 15, show **11 / 8 / 8** and **5 sets of 5**. |
| 20–24 | 25 | Keep the two-day structure. At 20, show **14 / 10 / 10** and **5 sets of 6**. |
| 25+ | 25 reached | Recognize completion of the supported milestone path and keep previous workouts accessible. |

- **Starting numbers.** For a max of 10–24, use 70% / 50% / 50% of max on Day A and five sets at 30% on Day B. Round each target to the nearest whole rep, with halves rounded up. These are product defaults derived from the supplied examples.
- **Progression.** After two comfortable check-ins at the same prescription, suggest one change and let the user accept it or repeat the workout. At a max of 7, the first suggestion is **4 / 3 / 3 / 3**. For assisted work, build toward 8 across all sets, then offer slightly less assistance and a return to 5. Track Day A and Day B separately. On Day A, add one rep to the longer set while it stays below the tested max. Keep Day B easy and repeatable.
- **Difficult sessions.** “About right” repeats the workout. “Too hard” clears the comfortable-session count and offers fewer reps or more assistance. After two difficult sessions in a row, suggest a lighter week with fewer sets. Cue users to end a set when their range shortens or they need to kick, and to stop if a movement causes pain.
- **Retesting.** Offer a retest after four weeks and allow deferral. Use the same rep standard on a fresh day after warming up. A changed max selects the corresponding plan. An unchanged max preserves workout progression, including gains in assisted reps. Only a new test result changes the recorded max.

## Release boundaries and acceptance

Build v1 as a mobile-first **React and TypeScript web app**. Save the max, prescriptions, accepted changes, and dated check-ins in local storage. The app may require an internet connection. Accounts, sync, offline support, and a native app are outside v1. Keep exercise content and workout rules reusable for a future app.

The release is ready when:

- A user opening a workout sees the warm-up reminder before the first exercise and can immediately read their sets and reps without dismissing anything.
- A user entering **0** can identify their first exercise, choose an assistance method, and see how to set it up. A user entering **7** can identify **4 sets of 3**, **2–3 minutes of rest**, and the **10-rep milestone** without scrolling through coaching text.
- Two comfortable check-ins produce one optional progression. Accepting it survives a refresh. Declining it preserves the current workout. Both choices preserve the tested max.
- Inputs at **9/10**, **14/15**, **19/20**, and **24/25** produce the intended workouts and milestones. Refreshing the page preserves the current training day.
- In a phone usability check, a first-time user can answer **“What do I do now, how long do I rest, and what counts as a good rep?”** using the workout screen and its form guide.
