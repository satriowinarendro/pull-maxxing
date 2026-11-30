# Pull Maxxing v1.1 plan

The agreed scope is better coaching for the existing exercises and an illustrated guide for preparing to retest. The workout program, rep standard, reminder schedule, and saved progress use the v1.0.0 contracts. Illustration style and art production belong to the separate v1.1 creative-direction pass. [v1 implementation plan](IMPLEMENTATION_PLAN.md)

## Form guides and workout reminders

Show two or three cues for each exercise and assistance option. Give each cue its own drawing, a plain-language instruction, and a short explanation of what it helps the user notice or do. The existing start and finish poses orient the user. The separate cue drawings explain specific actions, such as a small shoulder-blade movement or where the supported foot stays.

Show every applicable cue as short text on the workout card, including the optional cue where applicable. Place the reminders after the set prescription and rest guidance. Keep drawings and fuller explanations in the full guide. **View form** opens the matching exercise and current assistance option directly. Returning to Training keeps the user's workout and training day in place.

| Full guide | Short reminders shown during the workout |
|---|---|
| Strict pull-up | Gently draw shoulders away from ears. Pull without kicking and lower to straight arms. Optional · Imagine bending the bar. |
| Foot-assisted pull-up | Plant your foot on a stable step and gently set your shoulders. Use enough foot support to move smoothly both ways. Optional · Imagine bending the bar. |
| Band-assisted pull-up | Check the anchor and keep the band under your foot. Gently set your shoulders, then pull and lower without swinging. Optional · Imagine bending the bar. |
| Machine-assisted pull-up | Grip the handles and keep your knees on the pad. Draw your elbows down smoothly. Lower to straight arms with your knees supported. |
| Inverted row | Use a secure bar and plant your heels. Keep your body in one line as your chest rises. Lower to straight arms under control. |

### Shoulder-blade cue

Show a comfortable straight-arm start followed by a small, controlled move of the shoulders away from the ears. Call that movement *depression* in the explanation if the term helps. Retraction means bringing the blades toward the spine, and the blades naturally change position throughout a pull-up. The drawing should distinguish the start cue from holding the shoulders rigid through the rep. The uploaded transcript demonstrates the straight-arm drill around lines 239–251. The kinematics study measured shoulder-blade movement during actual pull-ups. [Uploaded transcript](../doc/references/Go%20From%200%20to%2010%20Pull-Ups%20In%20A%20Row%20_FAST__.txt#L239-L251) · [Pull-up kinematics study](https://pmc.ncbi.nlm.nih.gov/articles/PMC4916995/)

### Optional bar cue

For strict, foot-assisted, and band-assisted pull-ups on a fixed straight bar, show the hands and the direction of the imagined effort while the bar and grip stay in position. Describe a light effort toward yourself as one way to notice tension in your back before pulling. Keep the movement standards and the body position cues ahead of this option. The transcripts cover shoulder-blade work and body control. The bar cue comes from coaching material, and its effect on clean rep count remains unverified. [Uploaded references](../doc/references/) · [Coaching demonstration](https://www.calitothecrowd.com/resources/feel-pull-ups-in-your-lats) · [Pull-up muscle activity study](https://pubmed.ncbi.nlm.nih.gov/21068680/)

## Retest preparation

Add an illustrated **How to prepare** disclosure inside the existing retest card on Progress. Keep it available between reminders, including when the card reads **Ready to retest?**. Keep the max input and submit action easy to find with the guide collapsed or expanded.

| Stage | Guidance |
|---|---|
| **About two days before** | Leave roughly 48 hours after your last hard pulling session. Choose a later day if you're still sore or fatigued. |
| **On test day** | Do 5–10 minutes of easy dynamic warm-up. Rehearse the movement with one short, easy set. Use assistance for the rehearsal if a strict rep would be hard. Rest about five minutes before testing. |
| **One clean set** | Use the same bar setup, overhand grip, and rep standard each time. Start with straight arms, clear the bar with your chin, and lower under control. Keep your legs quiet. End the set when you would need to swing, shorten the movement, or continue through pain. Record the number of clean reps. Zero is a valid result. |

Use separate illustrations to distinguish the recovery window, the warm-up and rehearsal, and the strict rep standard. The uploaded coaching sources say when to retest and recommend good technique, with limited detail on test-day preparation. The recovery window and pre-test rest are practical defaults drawn from adult test protocols. The 5–10 minute dynamic warm-up comes from youth resistance-training guidance. [Uploaded references](../doc/references/) · [Adult pull-up test protocol](https://pmc.ncbi.nlm.nih.gov/articles/PMC7745895/) · [Timed pull-up test warm-up](https://pmc.ncbi.nlm.nih.gov/articles/PMC12925195/) · [NSCA youth position statement](https://www.nsca.com/globalassets/about/position-statements/position_stand_youth_resistance_training---2009.pdf)

## Implementation and acceptance

- Extend the existing exercise content with one list per movement and assistance option. Each entry carries a short reminder, full instruction, explanation, and separate illustration with meaningful alternative text. The workout card and full guide read from the same list.
- Keep the preparation disclosure in the Progress retest card. Opening it leaves the input, reminder, history, and training day as they were. Keep the existing record and deferral actions available.
- Verify all five guide options on a phone viewport. Each visible reminder has a matching full-guide cue. **View form** reaches the intended guide in one tap. The optional cue is labelled and appears only for strict and bar-assisted pull-ups.
- Check that the max-7 milestone, sets, and rest remain visible in the first 390 × 844 viewport. At 320 CSS pixels with enlarged text, cues and controls wrap without horizontal scrolling. Check keyboard access and the meaning of each cue and prep step with images disabled.
- Verify **How to prepare** before and after the due date. Check that saving a retest, deferring it, and restoring progress after refresh follow the existing v1 behavior.
