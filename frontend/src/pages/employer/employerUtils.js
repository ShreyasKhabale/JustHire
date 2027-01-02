export const PASTE_FLAG_THRESHOLD = 200;
export const MIN_REASON_LENGTH = 8;
export const DISCLAIMER = "Simulated Shortlist (Synthetic Data)";

export const DECISION_OPTIONS = [
  {
    value: "APPROVE",
    label: "Approve",
    helper: "Allow the submission to proceed to the blind shortlist.",
  },
  {
    value: "REVERIFY",
    label: "Re-Verify",
    helper: "Request another verification step before a decision.",
  },
  {
    value: "REJECT",
    label: "Reject",
    helper: "Reject the submission with a recorded human reason.",
  },
];

const STATUS_META = {
  CLEAN: { label: "CLEAN", tone: "clean" },
  HITL_FLAG: { label: "HITL FLAG", tone: "flag" },
  VIVA_FLAGGED: { label: "HITL FLAG", tone: "flag" },
  REVERIFY: { label: "RE-VERIFY", tone: "reverify" },
  REJECTED: { label: "REJECTED", tone: "rejected" },
  IN_PROGRESS: { label: "IN PROGRESS", tone: "neutral" },
  SUBMITTED: { label: "SUBMITTED", tone: "neutral" },
};

export function statusMeta(status) {
  const key = String(status || "").toUpperCase();
  return STATUS_META[key] || { label: key || "UNKNOWN", tone: "neutral" };
}

export function decisionLabel(decision) {
  const key = String(decision || "").toUpperCase();
  const found = DECISION_OPTIONS.find((option) => option.value === key);
  return found ? found.label : key;
}

export function validateReason(reason) {
  const value = String(reason || "").trim();
  if (!value) return "A written reason is required before saving a reviewer decision.";
  if (value.length < MIN_REASON_LENGTH) {
    return `Please write at least ${MIN_REASON_LENGTH} characters so the decision is auditable.`;
  }
  return null;
}

export function splitLines(text) {
  if (!text) return [];
  return String(text).replace(/\r\n/g, "\n").split("\n");
}

/**
 * Line-level diff for small replay snapshots. Returns an ordered list of
 * unchanged, added and removed lines relative to the previous checkpoint.
 */
export function diffLines(before, after) {
  const a = splitLines(before);
  const b = splitLines(after);
  if (a.length === 0) return b.map((text) => ({ type: "added", text }));
  if (b.length === 0) return a.map((text) => ({ type: "removed", text }));

  const rows = a.length;
  const cols = b.length;
  const table = Array.from({ length: rows + 1 }, () => new Uint16Array(cols + 1));
  for (let i = rows - 1; i >= 0; i -= 1) {
    for (let j = cols - 1; j >= 0; j -= 1) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }

  const out = [];
  let i = 0;
  let j = 0;
  while (i < rows && j < cols) {
    if (a[i] === b[j]) {
      out.push({ type: "same", text: a[i] });
      i += 1;
      j += 1;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      out.push({ type: "removed", text: a[i] });
      i += 1;
    } else {
      out.push({ type: "added", text: b[j] });
      j += 1;
    }
  }
  while (i < rows) {
    out.push({ type: "removed", text: a[i] });
    i += 1;
  }
  while (j < cols) {
    out.push({ type: "added", text: b[j] });
    j += 1;
  }
  return out;
}

export function replaySnapshot(checkpoints, index) {
  const list = Array.isArray(checkpoints) ? checkpoints : [];
  if (list.length === 0) {
    return {
      index: 0,
      count: 0,
      checkpoint: null,
      previous: null,
      diff: [],
      addedLines: 0,
      removedLines: 0,
      isPasteStep: false,
      deltaChars: 0,
    };
  }
  const safeIndex = Math.min(Math.max(Number(index) || 0, 0), list.length - 1);
  const checkpoint = list[safeIndex];
  const previous = safeIndex > 0 ? list[safeIndex - 1] : null;
  const before = previous ? previous.content : "";
  const after = checkpoint.content || "";
  const diff = diffLines(before, after);
  return {
    index: safeIndex,
    count: list.length,
    checkpoint,
    previous,
    diff,
    addedLines: diff.filter((line) => line.type === "added").length,
    removedLines: diff.filter((line) => line.type === "removed").length,
    isPasteStep: Number(checkpoint.pastedChars || 0) > PASTE_FLAG_THRESHOLD,
    deltaChars: after.length - before.length,
  };
}

export function replayStats(checkpoints) {
  const list = Array.isArray(checkpoints) ? checkpoints : [];
  const pasteEvents = list.filter((cp) => Number(cp.pastedChars || 0) > 0);
  const flaggedEvents = list.filter((cp) => Number(cp.pastedChars || 0) > PASTE_FLAG_THRESHOLD);
  const largestPaste = list.reduce((max, cp) => Math.max(max, Number(cp.pastedChars || 0)), 0);
  return {
    steps: list.length,
    edits: list.filter((cp) => Number(cp.seq) > 0 && Number(cp.pastedChars || 0) === 0).length,
    pasteEvents: pasteEvents.length,
    flaggedEvents: flaggedEvents.length,
    largestPaste,
    totalChars: list.length ? String(list[list.length - 1].content || "").length : 0,
  };
}

export function rankMovement(resumeRank, blindRank, status) {
  if (statusMeta(status).tone === "flag" || statusMeta(status).tone === "rejected") {
    return { label: "Held for review", tone: "flag" };
  }
  if (!Number.isFinite(resumeRank) || !Number.isFinite(blindRank)) {
    return { label: "Baseline unavailable", tone: "neutral" };
  }
  const delta = resumeRank - blindRank;
  if (delta > 0) return { label: `Up ${delta}`, tone: "up" };
  if (delta < 0) return { label: `Down ${Math.abs(delta)}`, tone: "down" };
  return { label: "No change", tone: "neutral" };
}

export function formatClock(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function formatDateTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function formatAction(action) {
  return String(action || "")
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function normalizeActor(actor) {
  const key = String(actor || "").toLowerCase();
  if (key === "reviewer") return "Reviewer";
  if (key === "employer") return "Employer";
  if (key === "candidate") return "Candidate";
  if (key === "system") return "System";
  return key ? key.charAt(0).toUpperCase() + key.slice(1) : "Unknown";
}

function finiteOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function normalizeShortlistResponse(data) {
  const payload = data && typeof data === "object" ? data : {};
  const raw = Array.isArray(payload.candidates) ? payload.candidates : [];
  const mapped = raw.map((item) => {
    const score = Number(item.score ?? item.blind_score ?? 0) || 0;
    const pasteFlag = Boolean(item.paste_flag ?? item.pasteFlag ?? false);
    // Live /employer/shortlist only returns VIVA_CLEAN candidates and has no status field.
    const status = item.status || item.state || "CLEAN";
    const resumeRank = finiteOrNull(item.resume_rank ?? item.resumeRank);
    return {
      anonToken: item.anon_token || item.anonToken || "UNKNOWN",
      blindRank: finiteOrNull(item.blind_rank ?? item.blindRank),
      score,
      status,
      pasteFlag,
      resumeRank,
      rubric: Array.isArray(item.rubric) ? item.rubric : null,
      vivaConfidence: finiteOrNull(item.viva_confidence ?? item.vivaConfidence),
      profile: typeof item.profile === "string" ? item.profile : null,
    };
  });

  // Live API does not return blind_rank; derive a deterministic order from score.
  if (mapped.some((candidate) => candidate.blindRank === null)) {
    const ordered = [...mapped].sort((a, b) => b.score - a.score || a.anonToken.localeCompare(b.anonToken));
    ordered.forEach((candidate, index) => {
      if (candidate.blindRank === null) candidate.blindRank = index + 1;
    });
  }

  mapped.sort((a, b) => a.blindRank - b.blindRank || a.anonToken.localeCompare(b.anonToken));
  return {
    disclaimer: payload.disclaimer || DISCLAIMER,
    locked: Boolean(payload.locked),
    candidates: mapped,
    resumeBaseline: payload.resume_baseline || payload.resumeBaseline || "api",
  };
}

export function normalizeCheckpoint(item, index) {
  const cp = item && typeof item === "object" ? item : {};
  return {
    seq: Number.isFinite(Number(cp.seq)) ? Number(cp.seq) : index,
    label: cp.label || `Checkpoint ${index + 1}`,
    content: typeof cp.content === "string" ? cp.content : "",
    pastedChars: Math.max(0, Number(cp.pasted_chars ?? cp.pastedChars ?? 0) || 0),
    at: cp.at || cp.created_at || cp.createdAt || null,
    hash: cp.hash || cp.content_hash || cp.sha256 || null,
  };
}

export function normalizeQueueResponse(data) {
  const payload = data && typeof data === "object" ? data : {};
  const raw = Array.isArray(payload.items) ? payload.items : [];
  const items = raw.map((item) => {
    const pasteFlag = Boolean(item.paste_flag ?? item.pasteFlag);
    const rawStatus = item.status || item.state || (pasteFlag ? "HITL_FLAG" : "CLEAN");
    const status = String(rawStatus).toUpperCase() === "VIVA_FLAGGED" ? "HITL_FLAG" : rawStatus;
    const checkpointSource = Array.isArray(item.checkpoints) ? item.checkpoints : [];
    return {
      anonToken: item.anon_token || item.anonToken || "UNKNOWN",
      score: Number(item.score ?? 0),
      status,
      pasteFlag,
      viva: {
        question: item.question || item.viva?.question || null,
        answer: item.answer || item.viva?.answer || null,
        verdict: item.verdict || item.viva?.verdict || null,
      },
      checkpoints: checkpointSource.map(normalizeCheckpoint),
      flagReasons: Array.isArray(item.flag_reasons)
        ? item.flag_reasons
        : Array.isArray(item.flagReasons)
          ? item.flagReasons
          : [],
      reviewDecision: item.review_decision || item.reviewDecision || null,
    };
  });
  return {
    items,
    note: typeof payload.note === "string" ? payload.note : null,
  };
}

export function normalizeAuditEntry(entry) {
  const item = entry && typeof entry === "object" ? entry : {};
  return {
    id: item.id || `aud-${Math.random().toString(36).slice(2, 10)}`,
    at: item.at || item.created_at || new Date().toISOString(),
    actor: item.actor || "system",
    action: item.action || "EVENT",
    anonToken: item.anon_token || item.anonToken || null,
    reason: item.reason || item.details || item.metadata || "",
    decision: item.decision || null,
    source: item.source || "backend",
  };
}

export function normalizeAuditResponse(data) {
  const payload = data && typeof data === "object" ? data : {};
  const raw = Array.isArray(payload.entries) ? payload.entries : Array.isArray(payload.logs) ? payload.logs : [];
  return {
    entries: raw.map(normalizeAuditEntry),
    note: typeof payload.note === "string" ? payload.note : null,
  };
}

export function sortAuditNewestFirst(entries) {
  return [...(Array.isArray(entries) ? entries : [])].sort((a, b) => {
    const timeA = new Date(a.at).getTime() || 0;
    const timeB = new Date(b.at).getTime() || 0;
    if (timeA !== timeB) return timeB - timeA;
    return String(b.id).localeCompare(String(a.id));
  });
}

export function buildRankShiftRows(candidates) {
  const list = Array.isArray(candidates) ? candidates : [];
  const blindRows = [...list].sort((a, b) => a.blindRank - b.blindRank || a.anonToken.localeCompare(b.anonToken));
  const resumeRows = list
    .filter((candidate) => Number.isFinite(candidate.resumeRank))
    .sort((a, b) => a.resumeRank - b.resumeRank || a.anonToken.localeCompare(b.anonToken));
  return { blindRows, resumeRows };
}


export function trustScoreMeta(candidate) {
  const task = Math.max(0, Math.min(100, Number(candidate?.score ?? 0)));
  const viva = candidate?.vivaConfidence === null || candidate?.vivaConfidence === undefined
    ? (String(candidate?.status || "").toUpperCase() === "CLEAN" ? 90 : 62)
    : Math.max(0, Math.min(100, Number(candidate.vivaConfidence)));
  const integrity = candidate?.pasteFlag
    ? 45
    : (String(candidate?.status || "").toUpperCase().includes("FLAG") ? 60 : 96);
  const score = Math.round(task * 0.55 + viva * 0.25 + integrity * 0.20);
  const label = score >= 90 ? "High confidence" : score >= 75 ? "Strong evidence" : "Needs human review";
  return {
    score,
    label,
    parts: [
      { label: "Task skill", score: Math.round(task) },
      { label: "Viva consistency", score: Math.round(viva) },
      { label: "Integrity signals", score: Math.round(integrity) },
    ],
  };
}

export function challengePrompt(candidate) {
  const score = Number(candidate?.score ?? 0);
  const paste = Boolean(candidate?.pasteFlag);
  const profile = String(candidate?.profile || "").toLowerCase();
  if (paste) {
    return "Your submission contains a paste-burst signal. Walk through the exact change you made, what you checked afterward, and how you know the final result is correct.";
  }
  if (profile.includes("excel") || profile.includes("data")) {
    return "Pick the most important transformation in your submitted data. What edge case could break it, and how would you test that case?";
  }
  if (score >= 85) {
    return "Your task score is strong. Explain one trade-off in your solution and why you chose it over an alternative approach.";
  }
  return "Re-open the most important decision in your submission. What evidence would you use to convince a reviewer that your approach is correct?";
}
