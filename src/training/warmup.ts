import type { Prescription } from "./model";

export function warmupPracticeRecommendation(testedMax: number, prescription: Prescription | null): string {
  if (prescription?.exercises[0]?.movement === "rows") {
    return "A few easy inverted rows at a more upright angle.";
  }
  if (testedMax <= 4) {
    return "A few easy assisted pull-ups with stable support. Use enough help to keep the reps easy and smooth.";
  }
  if (testedMax <= 9) {
    return "One or two easy strict pull-ups. Use assistance if they feel hard.";
  }
  return "Two or three easy strict pull-ups. Use assistance if they feel hard.";
}
