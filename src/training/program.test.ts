import { describe, expect, it } from "vitest";
import { formatTargets, initialPrescriptions, nextHarderOffer, nextHarderOffers, nextMilestone, parseMaxInput, restRange } from "./program";
import { createProgress } from "./progress";

function targetValues(offer: ReturnType<typeof nextHarderOffer>): number[] | null {
  return offer?.kind === "sets" ? offer.prescription.exercises[0]?.targets ?? null : null;
}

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
    [20, 25], [24, 25], [25, 30], [29, 30], [30, null], [31, null],
  ])("chooses the next supported milestone for %i", (max, expected) => {
    expect(nextMilestone(max)).toBe(expected);
  });

  it.each([
    [0, "solo", [["negative", [2, 2]]]],
    [1, "solo", [["negative", [2, 2]]]],
    [2, "solo", [["negative", [2, 2]]]],
    [3, "solo", [["strict", [1, 1, 1]], ["assisted", [5, 5]]]],
    [4, "solo", [["strict", [2, 2, 2]], ["assisted", [5, 5]]]],
    [5, "solo", [["strict", [2, 2, 2, 2, 2, 2]]]],
    [6, "solo", [["strict", [2, 2, 2, 2, 2, 2]]]],
    [7, "solo", [["strict", [2, 2, 2, 2, 2, 2]]]],
    [8, "solo", [["strict", [2, 2, 2, 2, 2, 2]]]],
    [9, "solo", [["strict", [2, 2, 2, 2, 2, 2]]]],
    [10, "A", [["strict", [7, 5, 5]], ["B", [3, 3, 3, 3, 3]]]],
    [11, "A", [["strict", [8, 6, 6]], ["B", [3, 3, 3, 3, 3]]]],
    [12, "A", [["strict", [8, 6, 6]], ["B", [4, 4, 4, 4, 4]]]],
    [13, "A", [["strict", [9, 7, 7]], ["B", [4, 4, 4, 4, 4]]]],
    [14, "A", [["strict", [10, 7, 7]], ["B", [4, 4, 4, 4, 4]]]],
    [15, "A", [["strict", [11, 8, 8]], ["B", [5, 5, 5, 5, 5]]]],
    [16, "A", [["strict", [11, 8, 8]], ["B", [5, 5, 5, 5, 5]]]],
    [17, "A", [["strict", [12, 9, 9]], ["B", [5, 5, 5, 5, 5]]]],
    [18, "A", [["strict", [13, 9, 9]], ["B", [5, 5, 5, 5, 5]]]],
    [19, "A", [["strict", [13, 10, 10]], ["B", [6, 6, 6, 6, 6]]]],
    [20, "A", [["strict", [14, 10, 10]], ["B", [6, 6, 6, 6, 6]]]],
    [21, "A", [["strict", [15, 11, 11]], ["B", [6, 6, 6, 6, 6]]]],
    [22, "A", [["strict", [15, 11, 11]], ["B", [7, 7, 7, 7, 7]]]],
    [23, "A", [["strict", [16, 12, 12]], ["B", [7, 7, 7, 7, 7]]]],
    [24, "A", [["strict", [17, 12, 12]], ["B", [7, 7, 7, 7, 7]]]],
    [25, "A", [["strict", [18, 13, 13]], ["B", [8, 8, 8, 8, 8]]]],
    [26, "A", [["strict", [18, 13, 13]], ["B", [8, 8, 8, 8, 8]]]],
    [27, "A", [["strict", [19, 14, 14]], ["B", [8, 8, 8, 8, 8]]]],
    [28, "A", [["strict", [20, 14, 14]], ["B", [8, 8, 8, 8, 8]]]],
    [29, "A", [["strict", [20, 15, 15]], ["B", [9, 9, 9, 9, 9]]]],
    [30, "A", [["strict", [21, 15, 15]], ["B", [9, 9, 9, 9, 9]]]],
    [31, "A", [["strict", [21, 15, 15]], ["B", [9, 9, 9, 9, 9]]]],
  ])("starts max %i on day %s with the v1.7 prescription", (max, startDay, expected) => {
    const actual = initialPrescriptions(max);
    expect(actual.solo?.exercises.map(({ movement, targets }) => [movement, targets]) ?? null)
      .toEqual(startDay === "solo" ? expected : null);
    if (startDay !== "solo") {
      expect(actual.A?.exercises.map(({ movement, targets }) => [movement, targets])).toEqual([expected[0]]);
      expect(actual.B?.exercises.map(({ movement, targets }) => [movement, targets])).toEqual([["strict", expected[1]![1]]]);
    }
  });

  it("rounds halves up in the published day examples", () => {
    expect(initialPrescriptions(11).A?.exercises[0]?.targets).toEqual([8, 6, 6]);
    expect(initialPrescriptions(15).B?.exercises[0]?.targets).toEqual([5, 5, 5, 5, 5]);
    expect(initialPrescriptions(25).A?.exercises[0]?.targets).toEqual([18, 13, 13]);
  });

  it("uses the 10–29 rest schedule for both alternating days", () => {
    for (const max of [10, 24, 25, 29]) {
      expect(restRange(max, "A")).toEqual({ minimum: 3, maximum: 5 });
      expect(restRange(max, "B")).toEqual({ minimum: 2, maximum: 3 });
    }
    expect(restRange(30, "A")).toEqual({ minimum: 3, maximum: 5 });
  });
});

describe("progression ceilings", () => {
  it("starts 5–9 with six doubles, then builds triples and seven and eight triples", () => {
    const expectedSteps = [
      [2, 2, 2, 2],
      [2, 2, 2, 2, 2],
      [2, 2, 2, 2, 2, 2],
      [3, 2, 2, 2, 2, 2],
      [3, 3, 2, 2, 2, 2],
      [3, 3, 3, 2, 2, 2],
      [3, 3, 3, 3, 2, 2],
      [3, 3, 3, 3, 3, 2],
      [3, 3, 3, 3, 3, 3],
      [3, 3, 3, 3, 3, 3, 3],
      [3, 3, 3, 3, 3, 3, 3, 3],
    ];
    for (const max of [5, 6, 7, 8, 9]) {
      const progress = createProgress(max, 0);
      const startIndex = 2;
      expect(progress.prescriptions.solo!.exercises[0]!.targets).toEqual(expectedSteps[startIndex]);
      for (let index = startIndex; index < expectedSteps.length - 1; index += 1) {
        const from = expectedSteps[index]!;
        const expected = expectedSteps[index + 1]!;
        progress.prescriptions.solo!.exercises[0]!.targets = [...from];
        expect(nextHarderOffer(progress, "solo")?.kind).toBe("sets");
        expect(targetValues(nextHarderOffer(progress, "solo"))).toEqual(expected);
      }
      progress.prescriptions.solo!.exercises[0]!.targets = [...expectedSteps.at(-1)!];
      expect(nextHarderOffer(progress, "solo")).toBeNull();
    }
  });

  it("tests every Day A step and the sixth Day B set across max 10–29", () => {
    const bands = [
      [10, 3, 9], [11, 3, 10], [12, 4, 11], [13, 4, 12], [14, 4, 13],
      [15, 5, 14], [16, 5, 14], [17, 5, 15], [18, 5, 16], [19, 6, 17],
      [20, 6, 18], [21, 6, 19], [22, 7, 20], [23, 7, 21], [24, 7, 22],
      [25, 8, 23], [26, 8, 23], [27, 8, 24], [28, 8, 25], [29, 9, 26],
    ] as const;
    for (const [max, bTarget, aCap] of bands) {
      const progress = createProgress(max, 0);
      const aTargets = progress.prescriptions.A!.exercises[0]!.targets;
      for (let firstSet = aTargets[0]! + 1; firstSet <= aCap; firstSet += 1) {
        aTargets[0] = firstSet - 1;
        expect(targetValues(nextHarderOffer(progress, "A"))).toEqual([firstSet, aTargets[1], aTargets[2]]);
      }
      aTargets[0] = aCap;
      expect(nextHarderOffer(progress, "A")).toBeNull();

      const bTargets = progress.prescriptions.B!.exercises[0]!.targets;
      expect(bTargets).toEqual([bTarget, bTarget, bTarget, bTarget, bTarget]);
      for (let sixth = 1; sixth <= bTarget; sixth += 1) {
        const expected = [bTarget, bTarget, bTarget, bTarget, bTarget, sixth];
        expect(targetValues(nextHarderOffer(progress, "B"))).toEqual(expected);
        bTargets[5] = sixth;
      }
      expect(nextHarderOffer(progress, "B")).toBeNull();
    }
  });

  it("repeats supported negatives and progresses rows only when the row starter is selected", () => {
    for (const max of [0, 1, 2]) {
      const options = nextHarderOffers(createProgress(max, 0), "solo");
      expect(options).toEqual([]);
      const rows = createProgress(max, 0);
      rows.prescriptions.solo = { day: "solo", exercises: [{ movement: "rows", targets: [4, 4] }] };
      expect(nextHarderOffers(rows, "solo").map((option) => option.movement)).toEqual(["rows"]);
      expect(nextHarderOffer(rows, "solo")?.movement).toBe("rows");
    }
    for (const max of [3, 4]) {
      const options = nextHarderOffers(createProgress(max, 0), "solo");
      expect(options.map((option) => option.movement)).toEqual(["assisted", "strict"]);
      expect(nextHarderOffer(createProgress(max, 0), "solo")?.movement).toBe("strict");
    }
  });

  it("progresses max 3 strict singles by adding one rep to the first shortest set", () => {
    const progress = createProgress(3, 0);
    const steps = [[2, 1, 1], [2, 2, 1], [2, 2, 2]];
    for (const expected of steps) {
      const offer = nextHarderOffers(progress, "solo").find((candidate) => candidate.movement === "strict");
      expect(targetValues(offer?.kind === "sets" ? offer : null)).toEqual(expected);
      progress.prescriptions.solo!.exercises[0]!.targets = expected;
    }
    expect(nextHarderOffers(progress, "solo").some((candidate) => candidate.movement === "strict")).toBe(false);
  });

  it("keeps the beginner rep cap below the tested max and stops maintenance overload", () => {
    expect(formatTargets([1])).toBe("1 set of 1");
    const beginner = createProgress(3, 0);
    beginner.prescriptions.solo!.exercises[0]!.targets = [2, 2, 2];
    expect(nextHarderOffers(beginner, "solo").some((offer) => offer.movement === "strict")).toBe(false);
    const maintenance = createProgress(35, 0);
    expect(nextHarderOffer(maintenance, "A")).toBeNull();
    expect(nextHarderOffer(maintenance, "B")).toBeNull();
  });

  it("progresses assisted reps and rows through every set step before changing setup", () => {
    const assistance = createProgress(0, 0);
    assistance.prescriptions.solo = {
      day: "solo",
      exercises: [{ movement: "assisted", targets: [5, 5] }],
    };
    const assistanceSteps = [[6, 5], [6, 6], [7, 6], [7, 7], [8, 7], [8, 8]];
    for (const expected of assistanceSteps) {
      const candidate = nextHarderOffers(assistance, "solo").find((offer) => offer.movement === "assisted");
      expect(candidate?.kind).toBe("sets");
      if (candidate?.kind !== "sets") throw new Error("Expected an assisted rep step");
      expect(candidate.prescription.exercises.find((exercise) => exercise.movement === "assisted")?.targets).toEqual(expected);
      assistance.prescriptions.solo!.exercises.find((exercise) => exercise.movement === "assisted")!.targets = expected;
    }
    const lessHelp = nextHarderOffers(assistance, "solo").find((offer) => offer.movement === "assisted");
    expect(lessHelp).toMatchObject({ kind: "assistance", assistanceLevel: 2, targets: [5, 5] });
    assistance.assistanceLevel = 2;
    assistance.prescriptions.solo!.exercises.find((exercise) => exercise.movement === "assisted")!.targets = [5, 5];
    expect(nextHarderOffers(assistance, "solo").find((offer) => offer.movement === "assisted")?.kind).toBe("sets");

    const rows = createProgress(0, 0);
    rows.prescriptions.solo = { day: "solo", exercises: [{ movement: "rows", targets: [4, 4] }] };
    const rowSteps = [[5, 4], [5, 5], [6, 5], [6, 6], [7, 6], [7, 7], [8, 7], [8, 8], [9, 8], [9, 9], [10, 9], [10, 10]];
    for (const expected of rowSteps) {
      const candidate = nextHarderOffers(rows, "solo").find((offer) => offer.movement === "rows");
      expect(candidate?.kind).toBe("sets");
      if (candidate?.kind !== "sets") throw new Error("Expected a row rep step");
      expect(candidate.prescription.exercises.find((exercise) => exercise.movement === "rows")?.targets).toEqual(expected);
      rows.prescriptions.solo!.exercises.find((exercise) => exercise.movement === "rows")!.targets = expected;
    }
    const easierAngle = nextHarderOffers(rows, "solo").find((offer) => offer.movement === "rows");
    expect(easierAngle).toMatchObject({ kind: "sets", rowHeightLevel: 1, prescription: { exercises: [{ movement: "rows", targets: [6, 6] }] } });
    rows.rowHeightLevel = 1;
    rows.prescriptions.solo!.exercises.find((exercise) => exercise.movement === "rows")!.targets = [6, 6];
    expect(nextHarderOffers(rows, "solo").find((offer) => offer.movement === "rows")?.kind).toBe("sets");
  });
});
