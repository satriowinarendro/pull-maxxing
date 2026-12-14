# Pull Maxxing v1.11 tested-max card

## Approved design

Use option A on Progress. Keep the large cobalt Bevan number and put the unit beside it on the same baseline, so the result reads as **4 clean reps**. Place the test date under that result. Use a smaller **Next milestone** group on the right with the target and its unit on the next line. When the two groups need more room, put the milestone below the date and align it with the result.

Use the existing Progress card colors and type. Show **clean rep** for a value of 1 and **clean reps** otherwise. After the final milestone, show the existing **30-rep milestone reached** text in the secondary position.

## Implementation and verification

- Update the tested-max `section` in `ProgressScreen.tsx` and its scoped styles. Make the number and unit one readable phrase in the markup. Let the score group, date, and milestone reflow with available space and larger type. Keep the layout within the card at phone widths, including when a valid tested max has more digits than the milestone values.
- Use the existing tested max, test date, and milestone calculation. Keep the release focused on the tested-max card. Use the existing Progress and retest journeys to verify that the measured result and history still work.
- Check the card at 320, 390, 430, and 480 px and at 200% text. Cover 0, 1, a two-digit max, the final milestone, and a result above it. Confirm the number and unit read together, the date stays with the measured score, and the milestone reflows without clipping. Run the repository release checks and verify the published card from an isolated browser.
- Under the Pull Maxxing Workflow, Luna owns implementation, repository checks, Git, the pull request, the approved merge, Pages deployment, and the release record. The primary reviews the exact pull request head and verifies that GitHub Pages serves the reviewed build. [Repository instructions](../AGENTS.md)
