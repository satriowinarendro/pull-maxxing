import { describe, expect, it } from "vitest";
import type { Variation } from "./model";
import { applyTrainingAction, createProgress, currentPrescription } from "./progress";
import { variationAvailability } from "./variations";

describe("optional training variations", () => {
  it("keeps bodyweight work available and lets users choose a suitable option on request", () => {
    const progress = createProgress(10, 0);
    const assisted: Variation = { kind: "assisted-finish", day: "A" };
    const weighted: Variation = {
      kind: "weighted", day: "A", load: 2, unit: "kg",
      previouslyPracticed: true, equipmentReady: true, coachSupervised: true,
    };
    expect(progress.plateauRetestEligible).toBe(false);
    expect(variationAvailability(progress, assisted)).toBeNull();
    expect(variationAvailability(progress, weighted)).toBeNull();
    expect(applyTrainingAction(progress, { type: "SET_VARIATION", variation: assisted }).variation).toEqual(assisted);
    expect(progress.prescriptions.A).not.toBeNull();
  });

  it("requires prior practice, suitable equipment, and coach supervision for weighted work", () => {
    const progress = createProgress(15, 0);
    const weighted: Variation = {
      kind: "weighted", day: "A", load: 2, unit: "kg",
      previouslyPracticed: true, equipmentReady: true, coachSupervised: true,
    };
    expect(variationAvailability(progress, { ...weighted, previouslyPracticed: false })).toBe("coach-required");
    expect(variationAvailability(progress, { ...weighted, equipmentReady: false })).toBe("coach-required");
    expect(variationAvailability(progress, { ...weighted, coachSupervised: false })).toBe("coach-required");
  });

  it("regroups timed Day B targets and hides the variation during a lighter week without ending the block", () => {
    const progress = createProgress(20, 0);
    progress.activeDay = "B";
    const timed: Variation = { kind: "timed", day: "B" };
    const active = applyTrainingAction(progress, { type: "SET_VARIATION", variation: timed });
    expect(currentPrescription(active, 1)?.exercises[0]?.targets).toEqual([4, 4, 4, 4, 4, 4, 4, 2]);

    active.lighterWeekEndsAt = 100;
    expect(currentPrescription(active, 99)?.exercises[0]?.targets).toEqual([6, 6, 6, 6]);
    expect(active.variation).toEqual(timed);
    expect(currentPrescription(active, 100)?.exercises[0]?.targets).toEqual([4, 4, 4, 4, 4, 4, 4, 2]);
  });

  it("returns to the reduced bodyweight plan and leaves the other day's streak alone", () => {
    const progress = createProgress(10, 0);
    progress.prescriptions.A!.exercises[0]!.targets = [6, 5, 5];
    progress.recovery.A = [{
      prescription: { day: "A", exercises: [{ movement: "strict", targets: [7, 5, 5] }] },
      assistanceLevel: progress.assistanceLevel,
      rowHeightLevel: progress.rowHeightLevel,
      assistanceMethod: progress.assistance,
      assistanceSetup: progress.assistanceSetups[progress.assistance],
      rowSetup: progress.rowSetup,
      variation: null,
    }];
    progress.activeDay = "A";
    progress.comfortableStreaks = { solo: 0, A: 1, B: 1 };
    const assisted: Variation = { kind: "assisted-finish", day: "A" };
    const active = applyTrainingAction(progress, { type: "SET_VARIATION", variation: assisted });
    expect(active.comfortableStreaks).toEqual({ solo: 0, A: 0, B: 1 });

    const restored = applyTrainingAction(active, { type: "SET_VARIATION", variation: null });
    expect(restored.prescriptions.A?.exercises[0]?.targets).toEqual([6, 5, 5]);
    expect(restored.recovery.A[0]?.prescription.exercises[0]?.targets).toEqual([7, 5, 5]);
    expect(restored.comfortableStreaks.B).toBe(1);
  });
});
