interface WorkoutWarmupScreenProps {
  onBack: () => void;
}

export function WorkoutWarmupScreen({ onBack }: WorkoutWarmupScreenProps) {
  return (
    <div className="screen-content help-screen warmup-screen" aria-labelledby="warmup-title">
      <button className="text-button help-back" type="button" onClick={onBack}>← Back to workout</button>
      <header className="screen-heading">
        <p className="eyebrow">Before training</p>
        <h1 id="warmup-title">Warm up with easy movement.</h1>
        <p>Take a few minutes to get comfortable before the planned sets.</p>
      </header>
      <ol className="warmup-steps">
        <li><h2>Move gently for 5–10 minutes.</h2><p>Choose easy walking, arm circles, or another comfortable movement that raises warmth without making you tired.</p></li>
        <li><h2>Practice the pull with help.</h2><p>Try one short, easy set. Use stable foot support or a band if a strict pull-up would feel hard.</p></li>
        <li><h2>Rest before the workout.</h2><p>Wait until breathing settles and you feel ready to repeat clean reps. Take longer if you need it.</p></li>
      </ol>
      <p className="help-note">Skip anything that causes pain or feels unsafe. Ask a trusted adult or coach to check unfamiliar equipment.</p>
      <button className="button button-primary" type="button" onClick={onBack}>Back to workout</button>
    </div>
  );
}
