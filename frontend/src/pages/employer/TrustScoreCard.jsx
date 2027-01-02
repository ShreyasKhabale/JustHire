import { trustScoreMeta } from "./employerUtils.js";

export default function TrustScoreCard({ candidate }) {
  const result = trustScoreMeta(candidate);
  return (
    <section className="emp-trust-card" aria-label="JustHire trust signal">
      <div className="emp-trust-head">
        <div>
          <span className="emp-split-kicker">Evidence intelligence</span>
          <h4>Trust signal</h4>
        </div>
        <span className="emp-chip emp-chip-neutral">Demo composite</span>
      </div>
      <div className="emp-trust-main">
        <div className="emp-trust-ring" style={{ "--trust": result.score }}>
          <strong>{result.score}</strong>
          <span>/100</span>
        </div>
        <div className="emp-trust-copy">
          <strong>{result.label}</strong>
          <p>Derived from demonstrated task skill, viva consistency and integrity signals — not college or identity.</p>
        </div>
      </div>
      <div className="emp-trust-bars">
        {result.parts.map((part) => (
          <div className="emp-trust-row" key={part.label}>
            <span>{part.label}</span>
            <span className="emp-trust-track"><span style={{ width: `${part.score}%` }} /></span>
            <strong>{part.score}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}
