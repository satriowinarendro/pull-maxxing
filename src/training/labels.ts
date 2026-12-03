import type { Feedback, Movement } from "./model";

export const feedbackLabel: Record<Feedback, string> = {
  comfortable: "Comfortable",
  "about-right": "About right",
  "too-hard": "Too hard",
};

export const movementLabel: Record<Movement, string> = {
  strict: "Strict pull-ups",
  assisted: "Assisted pull-ups",
  rows: "Inverted rows",
};
