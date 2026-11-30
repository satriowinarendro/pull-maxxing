import { describe, expect, it } from "vitest";
import { formatTargets, initialPrescriptions, nextHarderOffer, nextMilestone, parseMaxInput } from "./program";
import { createProgress } from "./progress";

describe("baseline input and milestones", () => {
  it.each([
    [" 0 ", 0],
    ["7", 7],
    ["025", 25],
  ])("accepts a trimmed safe whole number (%s)", (raw, expected) => {
    expect(parseMaxInput(raw)).toBe(expected);
  });

  it.each(["", "-1", "1.5", "1e3", "Infinity", "9007199254740992"])("rejects invalid input %s", (raw) => {
    expect(parseMaxInput(raw)).toBeNull();
  });

  it.each([
    [0, 1], [1, 3], [2, 3], [3, 5], [4, 5], [5, 7], [6, 7],
    [7, 10], [9, 10], [10, 15], [14, 15], [15, 20], [19, 20],
    [20, 25], [24, 25], [25, null],
  ])("chooses the next supported milestone for %i", (max, expected) => {
    expect(nextMilestone(max)).toBe(expected);
  });

  it.each([
    [0, ["assisted:2 sets of 5", "rows:2 sets of 6"]],
    [2, ["assisted:2 sets of 5", "rows:2 sets of 6"]],
    [3, ["strict:3 sets of 1", "assisted:2 sets of 5"]],
    [4, ["strict:3 sets of 2", "assisted:2 sets of 5"]],
    [5, ["strict:4 sets of 2"]],
    [7, ["strict:4 sets of 3"]],
    [10, ["strict:7 / 5 / 5"]],
    [15, ["strict:11 / 8 / 8"]],
    [20, ["strict:14 / 10 / 10"]],
    [25, []],
  ])("generates the initial workout for max %i", (max, expected) => {
    const prescriptions = initialPrescriptions(max);
    const active = prescriptions.solo ?? prescriptions.A;
    const display = active?.exercises.map((exercise) => `${exercise.movement}:${formatTargets(exercise.targets)}`) ?? [];
    expect(display).toEqual(expected);
  });

  it.each([
    [10, "A", [7, 5, 5]],
    [10, "B", [3, 3, 3, 3, 3]],
    [15, "A", [11, 8, 8]],
    [15, "B", [5, 5, 5, 5, 5]],
    [20, "A", [14, 10, 10]],
    [20, "B", [6, 6, 6, 6, 6]],
  ])("matches the approved day examples for max %i, Day %s", (max, day, expected) => {
    const prescription = initialPrescriptions(max)[day as "A" | "B"];
    expect(prescription?.exercises[0]?.targets).toEqual(expected);
  });

  it("rounds halves up at the supported percentage bands", () => {
    expect(initialPrescriptions(11).A?.exercises[0]?.targets).toEqual([8, 6, 6]);
    expect(initialPrescriptions(11).B?.exercises[0]?.targets).toEqual([3, 3, 3, 3, 3]);
  });

  it("keeps a one-set workout singular and does not offer a Day A target at the tested max", () => {
    expect(formatTargets([1])).toBe("1 set of 1");
    const progress = createProgress(10, 0);
    progress.prescriptions.A = { day: "A", exercises: [{ movement: "strict", targets: [9, 5, 5] }] };
    expect(nextHarderOffer(progress, "A")).toBeNull();
    progress.prescriptions.A = { day: "A", exercises: [{ movement: "strict", targets: [8, 5, 5] }] };
    expect(nextHarderOffer(progress, "A")).toEqual({
      kind: "sets",
      prescription: { day: "A", exercises: [{ movement: "strict", targets: [9, 5, 5] }] },
    });
  });
});
