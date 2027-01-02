import { useState } from "react";
import ReplaySlider from "./ReplaySlider.jsx";
import { DECISION_OPTIONS, challengePrompt, decisionLabel, statusMeta, validateReason } from "./employerUtils.js";

function VerdictChip({ verdict }) {
  if (!verdict) {
    return <span className="emp-chip emp-chip-neutral">Viva verdict not returned</span>;
  }
  const flagged = String(verdict).toUpperCase() === "FLAGGED";
  return (
    <span className={`emp-chip ${flagged ? "emp-chip-flag" : "emp-chip-clean"}`}>
      Viva {String(verdict).toUpperCase()}
    </span>
  );
}

function DecisionForm({ token, busy, onSubmit }) {
  const [decision, setDecision] = useState("REVERIFY");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selected = DECISION_OPTIONS.find((option) => option.value === decision);

  async function handleSubmit(event) {
    event.preventDefault();
    const validation = validateReason(reason);
    if (validation) {
      setFormError(validation);
      return;
    }
    setFormError("");
    setSubmitting(true);
    const result = await onSubmit(decision, reason.trim());
    setSubmitting(false);
    if (result && result.ok === false) {
      setFormError(result.error || "Could not save the reviewer decision.");
      return;
    }
    setReason("");
    setDecision("REVERIFY");
  }

  return (
    <form className="emp-decision" onSubmit={handleSubmit} noValidate>
      <div className="emp-section-heading">
        <div>
          <h3>Human review decision</h3>
          <p className="emp-muted emp-muted-tight">
            No auto-bans. A person decides, and the written reason is stored in the audit log.
          </p>
        </div>
        <span className="emp-chip emp-chip-neutral">Token {token}</span>
      </div>

      <fieldset className="emp-decision-options">
        <legend className="emp-sr-only">Choose a reviewer decision</legend>
        {DECISION_OPTIONS.map((option) => (
          <label
            key={option.value}
            className={`emp-decision-option ${decision === option.value ? "is-selected" : ""}`}
          >
            <input
              type="radio"
              name={`decision-${token}`}
              value={option.value}
              checked={decision === option.value}
              onChange={() => {
                setDecision(option.value);
                setFormError("");
              }}
              disabled={submitting || busy}
            />
            <span className="emp-decision-option-body">
              <strong>{option.label}</strong>
              <small>{option.helper}</small>
            </span>
          </label>
        ))}
      </fieldset>

      <label className="emp-field">
        <span className="emp-field-label">
          Reason for {selected ? selected.label : "decision"} <span className="emp-required">*</span>
        </span>
        <textarea
          className="emp-textarea"
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            if (formError) setFormError("");
          }}
          placeholder="Explain the decision using the evidence above. This reason is recorded in the audit log."
          rows={3}
          maxLength={500}
          disabled={submitting || busy}
          aria-invalid={formError ? "true" : undefined}
          aria-describedby={formError ? `reason-error-${token}` : undefined}
        />
      </label>
      <div className="emp-decision-footer">
        <div>
          {formError ? (
            <p className="emp-form-error" id={`reason-error-${token}`} role="alert">
              {formError}
            </p>
          ) : (
            <p className="emp-hint">
              {reason.trim().length}/500 characters · mandatory reason · minimum 8 characters
            </p>
          )}
        </div>
        <button type="submit" className="emp-btn emp-btn-primary" disabled={submitting || busy}>
          {submitting || busy ? "Saving decision…" : `Save ${selected ? selected.label : "decision"} decision`}
        </button>
      </div>
    </form>
  );
}

export default function ReviewerQueue({ queue, busy, onDecision, onOpenShortlist, onOpenAudit }) {
  const items = Array.isArray(queue?.items) ? queue.items : [];
  const [selectedToken, setSelectedToken] = useState(null);
  const [lastOutcome, setLastOutcome] = useState(null);
  const [challenge, setChallenge] = useState(null);
  const activeItem =
    items.find((item) => item.anonToken === selectedToken) || items[0] || null;
  const activeChallenge = challenge?.token === activeItem?.anonToken ? challenge.question : null;

  async function submitDecision(decision, reason) {
    if (!activeItem) return { ok: false, error: "No candidate selected." };
    const token = activeItem.anonToken;
    const result = await onDecision(token, decision, reason);
    if (result && result.ok) {
      setLastOutcome({
        anonToken: token,
        decision,
        reason,
        status: result.status || null,
      });
    }
    return result;
  }

  if (items.length === 0) {
    return (
      <section className="emp-empty-card" aria-label="Reviewer queue">
        <div className="emp-empty-icon" aria-hidden="true">
          ✓
        </div>
        {lastOutcome ? (
          <>
            <h2>Decision recorded</h2>
            <p>
              <strong>{lastOutcome.anonToken}</strong> was marked{" "}
              <span className="emp-chip emp-chip-neutral">{decisionLabel(lastOutcome.decision)}</span> with the reason:
            </p>
            <blockquote className="emp-quote emp-quote-center">“{lastOutcome.reason}”</blockquote>
            <p className="emp-muted">
              The case left the human reviewer queue and the decision is in the audit log.
            </p>
          </>
        ) : (
          <>
            <h2>No flagged submissions waiting</h2>
            <p className="emp-muted">
              Paste-burst or weak-viva cases appear here for a human decision. Nothing is rejected automatically.
            </p>
          </>
        )}
        <div className="emp-empty-actions">
          <button type="button" className="emp-btn emp-btn-primary" onClick={onOpenShortlist}>
            View blind shortlist
          </button>
          {onOpenAudit ? (
            <button type="button" className="emp-btn emp-btn-ghost" onClick={onOpenAudit}>
              Open audit log
            </button>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <div className="emp-review-layout">
      <aside className="emp-queue-panel" aria-label="Flagged submissions">
        <div className="emp-section-heading">
          <div>
            <h2>Reviewer queue</h2>
            <p className="emp-muted emp-muted-tight">Flagged for a human decision — never auto-rejected.</p>
          </div>
          <span className="emp-count-badge">{items.length}</span>
        </div>
        <ul className="emp-queue-list">
          {items.map((item) => {
            const meta = statusMeta(item.status);
            const active = activeItem && activeItem.anonToken === item.anonToken;
            return (
              <li key={item.anonToken}>
                <button
                  type="button"
                  className={`emp-queue-item ${active ? "is-active" : ""}`}
                  onClick={() => setSelectedToken(item.anonToken)}
                  aria-pressed={active}
                >
                  <span className="emp-queue-item-top">
                    <strong>{item.anonToken}</strong>
                    <span className="emp-queue-score">{item.score}%</span>
                  </span>
                  <span className="emp-queue-item-tags">
                    <span className={`emp-chip emp-chip-${meta.tone}`}>{meta.label}</span>
                    {item.pasteFlag ? <span className="emp-chip emp-chip-flag">Paste signal</span> : null}
                    <span className="emp-chip emp-chip-neutral">
                      {(item.checkpoints || []).length} checkpoints
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {queue?.note ? <p className="emp-note emp-note-small">{queue.note}</p> : null}
      </aside>

      {activeItem ? (
        <div className="emp-review-detail">
          <header className="emp-detail-head">
            <div>
              <p className="emp-eyebrow">Flagged submission</p>
              <h2>{activeItem.anonToken}</h2>
            </div>
            <div className="emp-detail-badges">
              <span className="emp-score-chip">{activeItem.score}% task score</span>
              <span className={`emp-chip emp-chip-${statusMeta(activeItem.status).tone}`}>
                {statusMeta(activeItem.status).label}
              </span>
              {activeItem.pasteFlag ? <span className="emp-chip emp-chip-flag">Paste flag</span> : null}
            </div>
          </header>

          {activeItem.flagReasons?.length ? (
            <section className="emp-flag-card" aria-label="Why this case was flagged">
              <h3>Why this case needs a human</h3>
              <ul>
                {activeItem.flagReasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
              <p className="emp-hint">
                Signals are shown together. A single paste signal is not treated as proof of cheating.
              </p>
            </section>
          ) : null}

          <div className="emp-viva-card">
            <div className="emp-section-heading">
              <div>
                <h3>90-second micro-viva</h3>
                <p className="emp-muted emp-muted-tight">
                  Questions are built from the candidate&apos;s own changed rows.
                </p>
              </div>
              <VerdictChip verdict={activeItem.viva?.verdict} />
            </div>
            {activeItem.viva?.question ? (
              <div className="emp-viva-row">
                <span className="emp-viva-label">Question</span>
                <p className="emp-viva-question">{activeItem.viva.question}</p>
              </div>
            ) : (
              <p className="emp-muted">The API did not return the viva question for this case.</p>
            )}
            {activeItem.viva?.answer ? (
              <div className="emp-viva-row">
                <span className="emp-viva-label">Candidate reply</span>
                <blockquote className="emp-quote">“{activeItem.viva.answer}”</blockquote>
              </div>
            ) : (
              <p className="emp-muted">No viva reply text was returned for this case.</p>
            )}
            {activeItem.checkpointSource === "demo-fixture" ? (
              <p className="emp-note emp-note-small">
                Replay evidence: bundled synthetic demo checkpoints (the API does not return checkpoints for demo
                tokens).
              </p>
            ) : null}
          </div>

          <ReplaySlider
            key={`${activeItem.anonToken}-${(activeItem.checkpoints || []).length}`}
            checkpoints={activeItem.checkpoints || []}
            token={activeItem.anonToken}
          />

          <section className="emp-challenge-card" aria-label="Challenge candidate">
            <div className="emp-section-heading">
              <div>
                <span className="emp-split-kicker">Deep verification</span>
                <h3>Challenge the candidate</h3>
                <p className="emp-muted emp-muted-tight">
                  Generate a targeted follow-up from the candidate's actual evidence. Use it to test understanding,
                  not just memorized answers.
                </p>
              </div>
              <span className="emp-chip emp-chip-neutral">Human-led</span>
            </div>
            {activeChallenge ? (
              <>
                <div className="emp-challenge-prompt">
                  <span>Suggested follow-up</span>
                  <strong>{activeChallenge}</strong>
                </div>
                <div className="emp-challenge-actions">
                  <button
                    type="button"
                    className="emp-btn emp-btn-secondary emp-btn-sm"
                    onClick={() => setChallenge({ token: activeItem.anonToken, question: challengePrompt(activeItem) })}
                  >
                    Refresh question
                  </button>
                  <button
                    type="button"
                    className="emp-btn emp-btn-ghost emp-btn-sm"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(activeChallenge);
                      } catch {
                        // Clipboard permissions vary; the generated prompt remains visible.
                      }
                    }}
                  >
                    Copy question
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                className="emp-btn emp-btn-primary emp-btn-sm"
                onClick={() => setChallenge({ token: activeItem.anonToken, question: challengePrompt(activeItem) })}
              >
                Generate challenge question →
              </button>
            )}
          </section>

          <DecisionForm
            key={activeItem.anonToken}
            token={activeItem.anonToken}
            busy={Boolean(busy)}
            onSubmit={submitDecision}
          />
        </div>
      ) : null}
    </div>
  );
}
