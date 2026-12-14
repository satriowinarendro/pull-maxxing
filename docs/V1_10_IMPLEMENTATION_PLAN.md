# Pull Maxxing v1.10 font loading and retest flow

**Status** Approved for implementation

## Keep the display font steady

The v1.9 production HTML has no font preloads. The stylesheet declares Bevan Regular for headings and Bevan Italic for the wordmark, both with `font-display: swap`. The browser can paint the system serif while the two files are loading and replace it once they arrive. Body text uses the system sans-serif stack. The published build has two self-hosted Latin WOFF2 files, about 42 KiB in total. [HTML](../index.html) · [Font declarations](../src/styles.css)

I reproduced the swap with the exact v1.9 build in an isolated 390 px Chromium session. With both font responses held for one second, Chromium first rendered the wordmark and heading in Liberation Serif, its local fallback. Both then rendered in Bevan. The wordmark expanded from 152 px to 214 px. A browser-only experiment that preloaded both files and used `font-display: optional` rendered Bevan in the fast run and kept the fallback steady through the slow run. Native phones and warm-cache behavior still need release verification.

- Preload the two existing WOFF2 files from the document head using `as="font"`, `type="font/woff2"`, and anonymous `crossorigin`. Let Vite resolve and fingerprint the URLs. Verify that the built HTML and CSS refer to the same assets under `/pull-maxxing/` and each face downloads once.
- Use `font-display: optional` on both Bevan faces. The browser can use Bevan when it is ready for first paint and keep readable fallback text for that visit when it misses the short loading window. Bevan can appear on a subsequent visit when cached. Render the rest of the app immediately, with the current system body font and serif display fallback. [Font display behavior](https://developer.mozilla.org/en-US/docs/Web/CSS/@font-face/font-display)
- Inspect cold, warm, and repeat visits with a slow network, a one-second delayed response, a failed font request, and normal delivery. Cover phone Chromium and Safari or WebKit and a desktop viewport. Check the installed phone experience if available. Capture the first and settled frames and inspect the font request waterfall. Check the wordmark and headings on setup, Workout, Progress, and a direct hash entry. Verify readable text, no delayed visible font swap, one request per font, and Bevan on ordinary fast or cached visits.

## Retest screens

Keep a two-step flow with a short status line and one filled primary action per screen. After saving, show a confirmation. Use the existing Varsity Ink colors and type. [Phone mockups](creative/v1.10-retest-flow/boards.png)

On both the Workout recap and Progress, use **Record retest result** as the reminder button and **How to prepare** as a secondary link. Each opens its own screen. Keep the existing full-width cobalt outline, reminder placement, suggested date, and due styling. [Shared reminder](../src/components/WorkoutRetestReminder.tsx)

### Optional preparation guide

Use a dedicated **Prepare for your retest** screen. The existing guide spans when to test, how to warm up, and what counts as one clean rep, with illustrations. Give those topics their own headings and keep the existing guidance, with illustrations secondary to the text. The recording flow still starts at step 1, whether the user visits the guide first or goes directly to the form. End the guide with **Record retest result**.

The result screen links back to **How to prepare**. Preserve any typed reps while reading the guide. App and browser Back should follow the user’s path, returning to the calling screen and restoring focus and scroll. When a cross-link returns to the screen just visited, reuse that screen and its draft so Back can still lead out to the reminder.

### 1. Enter result

- Lead with **Enter your retest result**, then show the last test, field, and **Review result**. Put the secondary **How to prepare** link below the form.
- Start the numeric field empty on a fresh entry and show the previous max outside the field as context. Label it **Clean reps in one set**. Add **Count unassisted reps only. Enter 0 if you did none.** Keep the numeric keyboard and existing whole-number validation. Entering 0 is an explicit result. Editing from review restores the typed value. Focus the screen heading on entry and the field on Edit result.
- Use one Back control labeled for its destination. Start each new screen at its top so the title and Back control are visible. Returning to the reminder restores focus to the button or link that opened the flow and restores its scroll position.

### 2. Review and save

- Lead with **Review your retest** and a clear previous-versus-new comparison. Use **Same max**, **Higher max**, or **Lower max** in words. Keep the save button explicit, such as **Save 4 clean reps**, and show **Edit result** once.
- Use the v1.9 recap’s exercise rows for **Workout after saving**. In the screenshot’s example, show **Same workout plan**, with **Strict pull-ups · 3 / 2 / 2** and **Assisted pull-ups · 6 / 5** on separate rows. For alternating plans, show Day A and Day B in separate groups and identify which opens first. Use the actual computed preview, including the effective dose during a lighter week.
- Add at most one sentence explaining the relevant consequence of the result, with a lighter-week end date when it changes the shown plan. Keep evidence about repeatable workouts available where it applies. Reserve optional coaching and milestone explanations for the confirmation or existing Progress and Learn surfaces. Keep the form, reading order, and both actions usable at enlarged text.

### Saved confirmation

Show **Retest saved** and the recorded max first. Show the upcoming workout in the same exercise rows when one is available. Keep **Open workout** as the primary action and **Back to Progress** as the secondary action. Retain the existing optional tips and repeatable-work guidance where applicable. Keep the backup panel on the Progress overview so the retest screens stay focused on entering, reviewing, and saving the test.

## Code architecture

| Area | Implementation |
| --- | --- |
| Font discovery | Add two Vite-managed preload links to `index.html` using the existing source asset paths. Configure the two existing faces in `src/styles.css` with `font-display: optional`. Keep the font files, license, fallback stacks and Vite base in place. |
| Retest navigation | Let `App.tsx` coordinate one transient retest session with an origin (Workout recap or Progress), the actual triggering control, and its scroll position. The shared reminder emits the intended destination, preparation or result entry, for both callers. Use one retest screen state for preparation, entry, review and saved confirmation. Keep the top-level `#training`, `#guide` and `#progress` behavior. Scope retest-only Back and Forward entries to the open session using the browser history. Use the active Progress tab throughout the retest. |
| Back, cross-links and drafts | Keep the draft input and review preview in memory in the retest flow. A cross-link to the preceding screen goes back to its existing entry so repeated guide and form visits do not stack. Opening a new session starts with a blank draft. Capture the clicked element explicitly for touch browsers. Restore focus and scroll after the destination appears. Ignore history entries for discarded or completed drafts so reload and browser traversal cannot restore a stale save action. |
| Screens and styles | Extract the retest UI from `ProgressScreen.tsx` into a focused flow component. Reuse `RetestPreparation` and its existing teaching assets in the dedicated guide. Use a shared presentation for exercise rows in review and confirmation, based on the recap’s established row layout. Scope styles to the retest screens and the two reminder actions. Use the active flow state to show the backup panel on the Progress overview while preserving its setup and invalid-storage placements. |
| Preview and save | Retain `previewRetest`, existing revision, setup and lighter-week checks, and the `RETEST` dispatch. Derive review rows from the preview and confirmation rows from committed progress. Preserve the active lighter dose and alternate-day order. A pending save disables a repeated submit. On stale or failed saving, keep the entered reps for a fresh review or retry and use the existing persistence feedback. |

## Verification and release

- Limit this release to display-font loading and retest presentation. Preserve the retest calculation, saved progress format, accepted workout progression, reminder schedule and normal Progress overview. Keep the existing preview validation against saved revision, training context and a lighter-week boundary. Preview and Edit result leave storage untouched. Save once and show confirmation only after success. If a preview becomes stale, keep the typed result and let the user review it again.
- Cover blank and invalid input, 0, same/higher/lower results, an alternating plan, a lighter week, stale preview, duplicate taps and equal-max scheduled-date reset. Verify the plan shown before saving matches the plan opened after saving. Check both reminder paths, including leaving the guide directly and returning from it with a typed result intact. Confirm the Back and Edit controls restore focus and that the bottom tabs and keyboard leave actions reachable at 320, 390 and 430 px, 200% text, and a short viewport.
- Cover end-to-end browser Back and Forward from both reminder surfaces, cross-links after typing, and returning to the overview after saving or leaving the flow. Check that the ordinary Progress overview and existing Workout and Learn navigation still work. Run typecheck, lint, unit and integration tests, and the production build.
- Under the Pull Maxxing Workflow, one fresh GPT-6 Luna subagent at max effort owns implementation, repo checks, browser verification, Git and release administration. The primary owns design and exact-commit review and verifies the production deployment. Luna reports the exact PR head and tree before receiving approval to merge, deploy that tree to Pages and record release evidence. [Repository instructions](../AGENTS.md)
