import type { Prescription } from "../training/model";
import { warmupPracticeRecommendation } from "../training/warmup";

export function WarmupPracticeSuggestion({ testedMax, prescription }: {
  testedMax: number;
  prescription: Prescription | null;
}) {
  return (
    <div className="warmup-practice-suggestion">
      <p>{warmupPracticeRecommendation(testedMax, prescription)}</p>
      <p className="muted">Skip this practice set if it feels hard or you do not have a suitable setup.</p>
    </div>
  );
}
