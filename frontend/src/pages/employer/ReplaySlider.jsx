import { useMemo, useState } from "react";
import { PASTE_FLAG_THRESHOLD, replaySnapshot, replayStats } from "./employerUtils.js";

const NO_CHECKPOINTS = [];

function initialReplayIndex(checkpoints) {
  if (!Array.isArray(checkpoints) || checkpoints.length === 0) return 0;
  const flagged = checkpoints.findIndex((cp) => Number(cp.pastedChars || 0) > PASTE_FLAG_THRESHOLD);
  return flagged >= 0 ? flagged : checkpoints.length - 1;
}

function linePrefix(type) {
  if (type === "added") return "+";
  if (type === "removed") return "−";
  return " ";
}

export default function ReplaySlider({ checkpoints, token }) {
  const list = useMemo(
    () => (Array.isArray(checkpoints) ? checkpoints : NO_CHECKPOINTS),
    [checkpoints],
  );
  const [index, setIndex] = useState(() => initialReplayIndex(list));
  const stats = useMemo(() => replayStats(list), [list]);
  const snapshot = useMemo(() => replaySnapshot(list, index), [list, index]);

  if (list.length === 0) {
    return (
      <section className="emp-replay emp-replay-empty" aria-label="Evidence replay">
        <div className="emp-section-heading">
          <h3>Evidence replay</h3>
          <span className="emp-chip emp-chip-neutral">No checkpoints</span>
        </div>
        <p className="emp-muted">
          No checkpoint history was returned for {token}. The reviewer can still record a decision from the
          viva evidence, but the replay slider needs saved checkpoints.
        </p>
      </section>
    );
  }

  const step = snapshot.checkpoint;
  const pasteStep = snapshot.isPasteStep;
  const anyPasteBurst = stats.flaggedEvents > 0;
  const lastIndex = list.length - 1;

  return (
    <section className="emp-replay" aria-label="Evidence replay">
      <div className="emp-section-heading">
        <div>
          <h3>Evidence replay</h3>
          <p className="emp-muted emp-muted-tight">
            Steps are saved checkpoints. Replay order is chronological.
          </p>
        </div>
        <div className="emp-replay-stats">
          <span className="emp-chip emp-chip-neutral">{stats.steps} checkpoints</span>
          <span className="emp-chip emp-chip-neutral">{stats.edits} typed edits</span>
          <span className={`emp-chip ${stats.flaggedEvents > 0 ? "emp-chip-flag" : "emp-chip-neutral"}`}>
            {stats.pasteEvents} paste {stats.pasteEvents === 1 ? "event" : "events"}
          </span>
        </div>
      </div>

      {anyPasteBurst ? (
        <div className="emp-signal-banner" role="status">
          <strong>Paste burst detected:</strong> {stats.largestPaste} characters inserted in one paste. The demo
          threshold is {PASTE_FLAG_THRESHOLD} characters. This is a review signal, not proof of cheating.
        </div>
      ) : null}

      <div className="emp-replay-controls">
        <button
          type="button"
          className="emp-btn emp-btn-ghost emp-btn-sm"
          onClick={() => setIndex((value) => Math.max(0, value - 1))}
          disabled={index <= 0}
        >
          ← Previous
        </button>
        <div className="emp-slider-wrap">
          <input
            className="emp-slider"
            type="range"
            min="0"
            max={lastIndex}
            step="1"
            value={snapshot.index}
            onChange={(event) => setIndex(Number(event.target.value))}
            aria-label="Replay checkpoint slider"
            aria-valuetext={`Checkpoint ${snapshot.index + 1} of ${list.length}: ${step.label || `Step ${step.seq}`}`}
          />
          <div className="emp-slider-meta">
            <span>
              Checkpoint {snapshot.index + 1} of {list.length}
            </span>
            <span className="emp-slider-current">{step.label || `Step ${step.seq}`}</span>
          </div>
        </div>
        <button
          type="button"
          className="emp-btn emp-btn-ghost emp-btn-sm"
          onClick={() => setIndex((value) => Math.min(lastIndex, value + 1))}
          disabled={index >= lastIndex}
        >
          Next →
        </button>
      </div>

      <div className="emp-snapshot">
        <div className="emp-snapshot-head">
          <div className="emp-snapshot-title">
            <span className="emp-step-pill">#{step.seq}</span>
            <strong>{step.label || `Checkpoint ${step.seq}`}</strong>
            {step.at ? <span className="emp-mono emp-muted-tight">{step.at}</span> : null}
          </div>
          <div className="emp-snapshot-badges">
            {Number(step.pastedChars || 0) > 0 ? (
              <span className={`emp-chip ${pasteStep ? "emp-chip-flag" : "emp-chip-neutral"}`}>
                pasted {step.pastedChars} chars
              </span>
            ) : (
              <span className="emp-chip emp-chip-neutral">typed edit</span>
            )}
            {step.hash ? <code className="emp-hash">sha256 {step.hash}</code> : null}
          </div>
        </div>

        <div className="emp-diff-summary">
          <span className="emp-diff-add">+{snapshot.addedLines} lines</span>
          <span className="emp-diff-del">−{snapshot.removedLines} lines</span>
          <span className="emp-muted-tight">
            {snapshot.deltaChars >= 0 ? "+" : ""}
            {snapshot.deltaChars} characters vs previous snapshot
          </span>
        </div>

        {snapshot.diff.length === 0 ? (
          <div className="emp-empty-snapshot">The worksheet is empty at this checkpoint.</div>
        ) : (
          <pre className="emp-diff" aria-label={`Snapshot at checkpoint ${step.seq}`}>
            {snapshot.diff.map((line, lineIndex) => (
              <span key={`${lineIndex}-${line.type}`} className={`emp-diff-line emp-diff-${line.type}`}>
                <span className="emp-diff-gutter" aria-hidden="true">
                  {linePrefix(line.type)}
                </span>
                <span className="emp-diff-text">{line.text || " "}</span>
              </span>
            ))}
          </pre>
        )}
      </div>

      <ol className="emp-step-timeline" aria-label="Checkpoint timeline">
        {list.map((item, itemIndex) => {
          const flagged = Number(item.pastedChars || 0) > PASTE_FLAG_THRESHOLD;
          const active = itemIndex === snapshot.index;
          return (
            <li key={`${item.seq}-${itemIndex}`}>
              <button
                type="button"
                className={`emp-step-chip ${active ? "is-active" : ""} ${flagged ? "is-flagged" : ""}`}
                onClick={() => setIndex(itemIndex)}
                aria-current={active ? "step" : undefined}
              >
                <span className="emp-step-chip-index">{itemIndex + 1}</span>
                <span className="emp-step-chip-label">{item.label || `Step ${item.seq}`}</span>
                {flagged ? <span className="emp-step-chip-flag">+{item.pastedChars}</span> : null}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
