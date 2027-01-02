import { useState } from "react";
import { statusMeta, trustScoreMeta } from "./employerUtils.js";
import TrustScoreCard from "./TrustScoreCard.jsx";
import ProofCredential from "../../components/ProofCredential.jsx";

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" focusable="false">
      <path
        d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1Zm2 0h6V7a3 3 0 0 0-6 0v3Z"
        fill="currentColor"
      />
    </svg>
  );
}

function RubricBreakdown({ rubric }) {
  if (!Array.isArray(rubric) || rubric.length === 0) return null;
  const total = rubric.reduce((sum, item) => sum + Number(item.score || 0), 0);
  const max = rubric.reduce((sum, item) => sum + Number(item.max || 20), 0);
  return (
    <details className="emp-rubric">
      <summary>
        <span>Rubric breakdown</span>
        <span className="emp-rubric-summary">
          {total}/{max} · {rubric.length} checks
        </span>
      </summary>
      <ul className="emp-rubric-list">
        {rubric.map((item) => {
          const pct = Math.max(0, Math.min(100, (Number(item.score || 0) / Math.max(1, Number(item.max || 20))) * 100));
          return (
            <li key={item.key || item.label}>
              <span className="emp-rubric-label">{item.label}</span>
              <span className="emp-rubric-bar" aria-hidden="true">
                <span style={{ width: `${pct}%` }} />
              </span>
              <span className="emp-rubric-score">
                {item.score}/{item.max}
              </span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

function CandidateCard({ candidate, identity, locked, busyAction, onReveal, onOpenReview }) {
  const meta = statusMeta(candidate.status);
  const isRevealing = busyAction === `reveal:${candidate.anonToken}`;
  const revealed = Boolean(identity);
  const canReveal = locked && !revealed && candidate.status !== "REJECTED";

  return (
    <article className={`emp-card emp-candidate-card ${meta.tone === "flag" ? "is-flagged" : ""}`}>
      <div className="emp-card-rank" aria-label={`Blind rank ${candidate.blindRank}`}>
        <span className="emp-rank-hash">#</span>
        <span className="emp-rank-number">{candidate.blindRank}</span>
        <span className="emp-rank-caption">blind rank</span>
      </div>

      <div className="emp-card-main">
        <div className="emp-candidate-head">
          <div className="emp-candidate-id">
            <h3>{candidate.anonToken}</h3>
            <div className="emp-tag-row">
              <span className={`emp-chip emp-chip-${meta.tone}`}>{meta.label}</span>
              {candidate.pasteFlag ? <span className="emp-chip emp-chip-flag">Paste flag</span> : null}
              {candidate.vivaConfidence !== null ? (
                <span className="emp-chip emp-chip-neutral">Viva confidence {candidate.vivaConfidence}%</span>
              ) : null}
            </div>
          </div>
          <div className="emp-score-block">
            <span className="emp-score-value">{candidate.score}</span>
            <span className="emp-score-max">/100</span>
            <span className="emp-score-label">task score</span>
          </div>
        </div>

        <div className="emp-score-track" aria-hidden="true">
          <span style={{ width: `${Math.max(0, Math.min(100, candidate.score))}%` }} />
        </div>

        <div className="emp-card-insight-grid">
          <TrustScoreCard candidate={candidate} />
          <ProofCredential token={candidate.anonToken} compact />
        </div>

        {locked && candidate.profile ? <p className="emp-profile-line">{candidate.profile}</p> : null}

        <RubricBreakdown rubric={candidate.rubric} />

        <div className="emp-identity-zone">
          {!locked ? (
            <div className="emp-identity-locked">
              <span className="emp-lock-icon">
                <LockIcon />
              </span>
              <div>
                <strong>Identity locked</strong>
                <p>Name, college and contact details stay encrypted until the shortlist is locked.</p>
              </div>
            </div>
          ) : revealed ? (
            <div className="emp-identity-revealed">
              <div className="emp-identity-revealed-head">
                <span className="emp-chip emp-chip-clean">Identity revealed</span>
                <span className="emp-hint">Post-lock reveal · logged in audit trail</span>
              </div>
              <dl className="emp-identity-grid">
                <div>
                  <dt>Name</dt>
                  <dd>{identity.name}</dd>
                </div>
                <div>
                  <dt>College</dt>
                  <dd>{identity.college}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{identity.email}</dd>
                </div>
                {identity.gpa ? (
                  <div>
                    <dt>GPA</dt>
                    <dd>{identity.gpa}</dd>
                  </div>
                ) : null}
              </dl>
            </div>
          ) : (
            <div className="emp-identity-actions">
              <div className="emp-identity-locked">
                <span className="emp-lock-icon">
                  <LockIcon />
                </span>
                <div>
                  <strong>Identity still sealed</strong>
                  <p>Reveal on demand from the encrypted vault. Each reveal writes an audit entry.</p>
                </div>
              </div>
              {canReveal ? (
                <button
                  type="button"
                  className="emp-btn emp-btn-secondary emp-btn-sm"
                  onClick={() => onReveal(candidate.anonToken)}
                  disabled={Boolean(busyAction)}
                >
                  {isRevealing ? "Revealing…" : "Reveal identity"}
                </button>
              ) : (
                <span className="emp-hint">
                  {candidate.status === "REJECTED" ? "Rejected candidates are not eligible for reveal." : ""}
                </span>
              )}
            </div>
          )}
        </div>

        {meta.tone === "flag" ? (
          <div className="emp-flag-row">
            <span>Held for human review — not automatically rejected.</span>
            {onOpenReview ? (
              <button type="button" className="emp-link-btn" onClick={onOpenReview}>
                Open in reviewer queue →
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

export default function ShortlistBoard({
  shortlist,
  identities,
  busyAction,
  actionError,
  onLock,
  onReveal,
  onRevealAll,
  onOpenReview,
}) {
  const [confirmingLock, setConfirmingLock] = useState(false);
  const locked = Boolean(shortlist?.locked);
  const candidates = shortlist?.candidates || [];
  const revealedCount = candidates.filter((candidate) => identities[candidate.anonToken]).length;
  const canRevealAny = candidates.some(
    (candidate) => candidate.status !== "REJECTED" && !identities[candidate.anonToken],
  );

  async function confirmLock() {
    const ok = await onLock();
    if (ok) setConfirmingLock(false);
  }

  return (
    <div className="emp-stack">
      <div className="emp-disclaimer" role="note">
        <div className="emp-disclaimer-badge">SIMULATED</div>
        <div>
          <strong>{shortlist?.disclaimer || "Simulated Shortlist (Synthetic Data)"}</strong>
          <p>
            All candidate profiles, scores, ranks, activity histories and outcomes are fictional. No real candidate
            information is used.
          </p>
        </div>
      </div>

      {actionError ? (
        <div className="emp-alert emp-alert-error" role="alert">
          {actionError}
        </div>
      ) : null}

      <section className={`emp-lock-bar ${locked ? "is-locked" : ""}`} aria-label="Shortlist lock controls">
        <div className="emp-lock-bar-text">
          <span className="emp-lock-icon emp-lock-icon-lg">
            <LockIcon />
          </span>
          <div>
            <h2>{locked ? "Blind shortlist is locked" : "Identity vault is sealed"}</h2>
            <p>
              {locked
                ? `Ranks are frozen. ${revealedCount} of ${candidates.length} identities revealed so far. Every reveal is recorded in the audit log.`
                : "Finalize & Lock Blind Shortlist to freeze the ranking and unlock identity reveal. Locking writes an entry to the audit log."}
            </p>
          </div>
        </div>

        {!locked ? (
          confirmingLock ? (
            <div className="emp-confirm-box" role="dialog" aria-label="Confirm shortlist lock">
              <p>
                <strong>Lock the shortlist now?</strong> This freezes the current ranking and enables identity
                reveal.
              </p>
              <div className="emp-confirm-actions">
                <button
                  type="button"
                  className="emp-btn emp-btn-ghost emp-btn-sm"
                  onClick={() => setConfirmingLock(false)}
                  disabled={busyAction === "lock"}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="emp-btn emp-btn-primary emp-btn-sm"
                  onClick={confirmLock}
                  disabled={busyAction === "lock" || candidates.length === 0}
                >
                  {busyAction === "lock" ? "Locking…" : "Yes, lock shortlist"}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="emp-btn emp-btn-primary"
              onClick={() => setConfirmingLock(true)}
              disabled={Boolean(busyAction) || candidates.length === 0}
            >
              Finalize &amp; Lock Blind Shortlist
            </button>
          )
        ) : (
          <div className="emp-lock-actions">
            <button
              type="button"
              className="emp-btn emp-btn-secondary"
              onClick={onRevealAll}
              disabled={Boolean(busyAction) || !canRevealAny}
            >
              {busyAction === "reveal-all" ? "Revealing…" : "Reveal all identities"}
            </button>
          </div>
        )}
      </section>

      <section aria-label="Blind shortlist ranking">
        <div className="emp-section-heading emp-section-heading-lg">
          <div>
            <p className="emp-eyebrow">Skill-first ranking</p>
            <h2>Blind shortlist board</h2>
            <p className="emp-muted">
              Ranked on task score and viva evidence. Anonymous tokens replace names, colleges and GPA until lock and
              reveal.
            </p>
          </div>
          <div className="emp-heading-chips">
            <span className="emp-chip emp-chip-neutral">{candidates.length} submissions</span>
            <span className="emp-chip emp-chip-clean">
              {candidates.filter((candidate) => statusMeta(candidate.status).tone === "clean").length} clean
            </span>
            <span className="emp-chip emp-chip-flag">
              {candidates.filter((candidate) => statusMeta(candidate.status).tone === "flag").length} flagged
            </span>
          </div>
        </div>

        {candidates.length === 0 ? (
          <div className="emp-empty-card">
            <h2>No submissions to rank yet</h2>
            <p className="emp-muted">
              Run the candidate flow or seed the demo data, then refresh this board. The shortlist is computed from
              rubric scores, never hardcoded.
            </p>
          </div>
        ) : (
          <div className="emp-candidate-list">
            {candidates.map((candidate) => (
              <CandidateCard
                key={candidate.anonToken}
                candidate={candidate}
                identity={identities[candidate.anonToken] || null}
                locked={locked}
                busyAction={busyAction}
                onReveal={onReveal}
                onOpenReview={onOpenReview}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
