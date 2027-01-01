import { DISCLAIMER, buildRankShiftRows, rankMovement, statusMeta } from "./employerUtils.js";

function BaselineNote({ source }) {
  if (source === "api") {
    return <p className="emp-note emp-note-small">Résumé baseline ranks were returned by the API after lock.</p>;
  }
  if (source === "synthetic-fallback") {
    return (
      <p className="emp-note emp-note-small">
        The API does not expose résumé baseline ranks, so bundled synthetic baseline values are used for the four
        demo tokens. Unknown tokens show “Baseline unavailable”.
      </p>
    );
  }
  if (source === "mock") {
    return (
      <p className="emp-note emp-note-small">
        Résumé ranks are synthetic demo values from the Round 2 scenario and stay hidden until lock.
      </p>
    );
  }
  return (
    <p className="emp-note emp-note-small">
      No résumé baseline rank was returned for these submissions by the API.
    </p>
  );
}

function MovementChip({ candidate, perspective }) {
  const movement = rankMovement(candidate.resumeRank, candidate.blindRank, candidate.status);
  let label = movement.label;
  if (movement.tone === "up" || movement.tone === "down") {
    label = perspective === "resume" ? `${movement.label} under blind ranking` : `${movement.label} vs résumé`;
  }
  return <span className={`emp-move emp-move-${movement.tone}`}>{label}</span>;
}

export default function ResumeCompare({ shortlist, identities }) {
  const locked = Boolean(shortlist?.locked);
  const candidates = shortlist?.candidates || [];
  const { blindRows, resumeRows } = buildRankShiftRows(candidates);
  const missingBaseline = blindRows.filter((candidate) => !Number.isFinite(candidate.resumeRank));

  const climber = blindRows
    .filter((candidate) => Number.isFinite(candidate.resumeRank) && candidate.resumeRank > candidate.blindRank)
    .sort((a, b) => b.resumeRank - b.blindRank - (a.resumeRank - a.blindRank) || a.blindRank - b.blindRank)[0];
  const flagged = blindRows.filter((candidate) => statusMeta(candidate.status).tone === "flag");

  if (!locked) {
    return (
      <section className="emp-locked-panel" aria-label="Blind versus résumé comparison">
        <div className="emp-locked-panel-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="24" height="24" focusable="false">
            <path
              d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1Zm2 0h6V7a3 3 0 0 0-6 0v3Z"
              fill="currentColor"
            />
          </svg>
        </div>
        <div>
          <p className="emp-eyebrow">Blind vs résumé comparator</p>
          <h2>Résumé comparison unlocks after the shortlist is locked</h2>
          <p className="emp-muted">
            Showing a résumé rank beside an anonymous token before lock could hint at college tier. Lock the blind
            shortlist first; the split-screen comparison then appears here.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="emp-compare" aria-label="Blind versus résumé comparison">
      <div className="emp-section-heading emp-section-heading-lg">
        <div>
          <p className="emp-eyebrow">Calibration view · unlocked after lock</p>
          <h2>Blind vs résumé comparison</h2>
          <p className="emp-muted">
            Split-screen view of a simulated résumé-first baseline against JustHire&apos;s blind, skill-first
            ranking.
          </p>
        </div>
        <span className="emp-disclaimer-pill">{DISCLAIMER}</span>
      </div>

      {climber ? (
        <div className="emp-callout" role="status">
          <strong>{climber.anonToken}</strong> moves from simulated résumé #{climber.resumeRank} to blind #
          {climber.blindRank} based on task evidence — a {climber.resumeRank - climber.blindRank}-place climb.
        </div>
      ) : null}
      {flagged.length > 0 ? (
        <div className="emp-callout emp-callout-soft">
          <strong>{flagged.map((candidate) => candidate.anonToken).join(", ")}</strong>{" "}
          {flagged.length === 1 ? "is" : "are"} held for human review instead of being ranked on résumé signals
          alone.
        </div>
      ) : null}

      <div className="emp-split">
        <div className="emp-split-panel emp-split-resume">
          <header className="emp-split-head">
            <div>
              <span className="emp-split-kicker">Traditional baseline</span>
              <h3>Résumé-first ranking</h3>
            </div>
            <span className="emp-chip emp-chip-neutral">Simulated</span>
          </header>
          <p className="emp-split-desc">
            Ordered by college tier, GPA and résumé keyword match. This is a controlled demo baseline, not a real
            hiring outcome.
          </p>
          {resumeRows.length === 0 ? (
            <div className="emp-empty-inline">No résumé baseline ranks available.</div>
          ) : (
            <ol className="emp-compare-list">
              {resumeRows.map((candidate) => {
                const identity = identities[candidate.anonToken];
                return (
                  <li key={candidate.anonToken} className="emp-compare-row">
                    <span className="emp-compare-rank">#{candidate.resumeRank}</span>
                    <div className="emp-compare-body">
                      <div className="emp-compare-token">
                        <strong>{candidate.anonToken}</strong>
                        <span className="emp-compare-name">{identity ? identity.name : "Identity sealed"}</span>
                      </div>
                      <p className="emp-compare-profile">
                        {candidate.resumeSummary || "Résumé profile withheld by the API."}
                      </p>
                    </div>
                    <MovementChip candidate={candidate} perspective="resume" />
                  </li>
                );
              })}
            </ol>
          )}
          {missingBaseline.length > 0 ? (
            <div className="emp-empty-inline">
              Baseline rank unavailable for {missingBaseline.map((candidate) => candidate.anonToken).join(", ")}.
            </div>
          ) : null}
          <BaselineNote source={shortlist?.resumeBaseline} />
        </div>

        <div className="emp-split-arrow" aria-hidden="true">
          <span>vs</span>
        </div>

        <div className="emp-split-panel emp-split-blind">
          <header className="emp-split-head">
            <div>
              <span className="emp-split-kicker">JustHire blind ranking</span>
              <h3>Skill-first ranking</h3>
            </div>
            <span className="emp-chip emp-chip-clean">Computed from rubric</span>
          </header>
          <p className="emp-split-desc">
            Ordered by cleaned-CSV rubric score and viva evidence. Names stay sealed until the employer reveals them.
          </p>
          {blindRows.length === 0 ? (
            <div className="emp-empty-inline">No blind candidates available.</div>
          ) : (
            <ol className="emp-compare-list">
              {blindRows.map((candidate) => {
                const identity = identities[candidate.anonToken];
                const meta = statusMeta(candidate.status);
                return (
                  <li key={candidate.anonToken} className="emp-compare-row">
                    <span className="emp-compare-rank">#{candidate.blindRank}</span>
                    <div className="emp-compare-body">
                      <div className="emp-compare-token">
                        <strong>{candidate.anonToken}</strong>
                        <span className="emp-compare-name">{identity ? identity.name : "Identity sealed"}</span>
                      </div>
                      <div className="emp-compare-tags">
                        <span className={`emp-chip emp-chip-${meta.tone}`}>{candidate.score}%</span>
                        {meta.tone === "flag" ? <span className="emp-chip emp-chip-flag">{meta.label}</span> : null}
                        {candidate.profile ? <span className="emp-compare-profile">{candidate.profile}</span> : null}
                      </div>
                    </div>
                    <MovementChip candidate={candidate} perspective="blind" />
                  </li>
                );
              })}
            </ol>
          )}
          <p className="emp-note emp-note-small">
            {shortlist?.resumeBaseline === "mock"
              ? "Blind rank is derived from rubric totals and viva confidence, not hardcoded in the UI."
              : "Blind rank is supplied by the API; the UI does not reorder candidates unless blind_rank is missing."}
          </p>
        </div>
      </div>

      <p className="emp-footnote">
        {DISCLAIMER} · Illustrative comparison only. Not a real hiring study and not proof of measured production
        impact.
      </p>
    </section>
  );
}
