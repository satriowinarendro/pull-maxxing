import type { Feedback, Movement } from "./model";

export const feedbackLabel: Record<Feedback, string> = {
  comfortable: "Comfortable",
  "about-right": "About right",
  difficult: "Difficult",
  modified: "Changed today",
};

export const movementLabel: Record<Movement, string> = {
  strict: "Strict pull-ups",
  assisted: "Assisted pull-ups",
  rows: "Inverted rows",
  negative: "Foot-supported negatives",
};
