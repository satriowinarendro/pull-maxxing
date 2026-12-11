import { describe, expect, it } from "vitest";
import type { Prescription } from "./model";
import { warmupPracticeRecommendation } from "./warmup";

describe("workout warm-up suggestions", () => {
  it.each([
    [0, "A few easy assisted pull-ups with stable support. Use enough help to keep the reps easy and smooth."],
    [4, "A few easy assisted pull-ups with stable support. Use enough help to keep the reps easy and smooth."],
    [5, "One or two easy strict pull-ups. Use assistance if they feel hard."],
    [9, "One or two easy strict pull-ups. Use assistance if they feel hard."],
    [10, "Two or three easy strict pull-ups. Use assistance if they feel hard."],
    [30, "Two or three easy strict pull-ups. Use assistance if they feel hard."],
  ])("suggests an easy set at max %i", (max, expected) => {
    const strict: Prescription = { day: "solo", exercises: [{ movement: "strict", targets: [1] }] };
    expect(warmupPracticeRecommendation(max, strict)).toBe(expected);
  });

  it("uses the active row movement even when the displayed plan has a lighter target", () => {
    const lighterRows: Prescription = { day: "solo", exercises: [{ movement: "rows", targets: [3] }] };
    expect(warmupPracticeRecommendation(0, lighterRows)).toBe("A few easy inverted rows at a more upright angle.");
  });
});
