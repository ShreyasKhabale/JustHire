import {
  DEMO_REPLAY_CHECKPOINTS,
  MOCK_AUDIT_SEED,
  MOCK_CANDIDATES,
  MOCK_REVIEW_QUEUE,
  SYNTHETIC_RESUME_BASELINE,
  clone,
} from "./mockData.js";
import {
  DISCLAIMER,
  normalizeAuditEntry,
  normalizeQueueResponse,
  normalizeShortlistResponse,
  normalizeAuditResponse,
  validateReason,
} from "./employerUtils.js";

export const SOURCE_MODES = [
  {
    value: "mock",
    label: "Mock JSON",
    description: "Bundled synthetic data. All actions run locally in this browser tab.",
  },
  {
    value: "demo",
    label: "Demo API",
    description: "Calls the deterministic /demo/* endpoints on the FastAPI backend.",
  },
  {
    value: "live",
    label: "Live API",
    description: "Calls the /employer/* and /reviewer/* endpoints on the FastAPI backend.",
  },
];

function readEnv() {
  try {
    return (typeof import.meta !== "undefined" && import.meta.env) || {};
  } catch {
    return {};
  }
}

export function getInitialSourceMode(env = readEnv()) {
  const raw = String(env.VITE_EMPLOYER_DATA_MODE || "live").toLowerCase();
  return SOURCE_MODES.some((mode) => mode.value === raw) ? raw : "mock";
}

export function resolveApiBaseUrl(env = readEnv()) {
  return String(env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "");
}

function knownCandidate(token) {
  return MOCK_CANDIDATES.find((candidate) => candidate.anonToken === token) || null;
}

function knownQueueItem(token) {
  return MOCK_REVIEW_QUEUE.find((item) => item.anonToken === token) || null;
}

function buildFlagReasons({ pasteFlag, status, vivaVerdict }) {
  const reasons = [];
  if (pasteFlag) reasons.push("Paste burst flagged by telemetry (paste_flag = true).");
  if (String(vivaVerdict || "").toUpperCase() === "FLAGGED") {
    reasons.push("Viva verdict was FLAGGED; a human reviewer must decide.");
  }
  if (!reasons.length && String(status || "").toUpperCase() === "HITL_FLAG") {
    reasons.push("Routed to the human reviewer queue instead of automatic rejection.");
  }
  return reasons;
}

function enrichSyntheticReplay(queueItem, flavor) {
  const known = knownQueueItem(queueItem.anonToken);
  const rawHasCheckpoints = queueItem.checkpoints.length > 0;
  let checkpoints = queueItem.checkpoints;
  let checkpointSource = rawHasCheckpoints ? "api" : "none";
  if (!rawHasCheckpoints && flavor === "demo" && known) {
    checkpoints = clone(DEMO_REPLAY_CHECKPOINTS);
    checkpointSource = "demo-fixture";
  }
  let flagReasons = queueItem.flagReasons;
  if (!flagReasons.length && flavor === "demo" && known) {
    flagReasons = [...known.flagReasons];
  }
  if (!flagReasons.length) {
    flagReasons = buildFlagReasons({
      pasteFlag: queueItem.pasteFlag,
      status: queueItem.status,
      vivaVerdict: queueItem.viva.verdict,
    });
  }
  const viva = {
    question: queueItem.viva.question || (flavor === "demo" && known ? known.viva.question : null),
    answer: queueItem.viva.answer || null,
    verdict: queueItem.viva.verdict || (queueItem.status === "HITL_FLAG" ? "FLAGGED" : null),
  };
  return { ...queueItem, checkpoints, checkpointSource, flagReasons, viva };
}

function createAuditWriter(initialEntries, defaultSource) {
  let counter = 0;
  const entries = clone(initialEntries || []);
  return {
    entries,
    add({ actor, action, anonToken = null, reason = "", decision = null, source = defaultSource }) {
      counter += 1;
      const entry = normalizeAuditEntry({
        id: `aud-local-${Date.now()}-${counter}`,
        at: new Date().toISOString(),
        actor,
        action,
        anonToken,
        reason,
        decision,
        source,
      });
      entries.push(entry);
      return entry;
    },
  };
}

function rubricScore(candidate) {
  if (!Array.isArray(candidate.rubric) || candidate.rubric.length === 0) return candidate.score;
  const total = candidate.rubric.reduce((sum, check) => sum + Number(check.score || 0), 0);
  return Number.isFinite(total) ? total : candidate.score;
}

export function createMockEmployerApi() {
  let locked = false;
  const candidates = clone(MOCK_CANDIDATES);
  const queue = clone(MOCK_REVIEW_QUEUE);
  const audit = createAuditWriter(MOCK_AUDIT_SEED, "mock");

  function publicCandidate(candidate, includePrivate) {
    const base = {
      anonToken: candidate.anonToken,
      blindRank: candidate.blindRank,
      score: candidate.score,
      status: candidate.status,
      pasteFlag: candidate.pasteFlag,
      resumeRank: includePrivate ? candidate.resumeRank : null,
      rubric: candidate.rubric,
      vivaConfidence: candidate.vivaConfidence,
    };
    if (includePrivate) {
      base.profile = candidate.profile;
      base.resumeSummary = candidate.resumeSummary;
    }
    return base;
  }

  async function getShortlist() {
    // Derive blind ranks from rubric totals and viva confidence; never hardcode order.
    const ranked = candidates
      .map((candidate) => ({ ...candidate, score: rubricScore(candidate) }))
      .sort(
        (a, b) =>
          b.score - a.score ||
          Number(b.vivaConfidence || 0) - Number(a.vivaConfidence || 0) ||
          a.anonToken.localeCompare(b.anonToken),
      );
    return {
      disclaimer: DISCLAIMER,
      locked,
      resumeBaseline: locked ? "mock" : "none",
      candidates: ranked.map((candidate, index) =>
        publicCandidate({ ...candidate, blindRank: index + 1 }, locked),
      ),
    };
  }

  async function lockShortlist() {
    if (!locked) {
      locked = true;
      audit.add({
        actor: "employer",
        action: "LOCK_BLIND_SHORTLIST",
        reason: "Finalized & locked the blind shortlist before identity reveal",
        source: "mock",
      });
    }
    return { locked: true };
  }

  async function revealIdentity(anonToken) {
    if (!locked) {
      throw new Error("Lock the blind shortlist before revealing identities.");
    }
    const candidate = candidates.find((item) => item.anonToken === anonToken);
    if (!candidate || candidate.status === "REJECTED") {
      throw new Error("Candidate is not eligible for identity reveal.");
    }
    audit.add({
      actor: "employer",
      action: "IDENTITY_REVEALED",
      anonToken,
      reason: "Post-lock identity reveal from the encrypted vault",
      source: "mock",
    });
    return { anonToken, ...candidate.identity, revealed: true };
  }

  async function getReviewerQueue() {
    const items = queue
      .map((item) => {
        const candidate = candidates.find((c) => c.anonToken === item.anonToken);
        return {
          ...clone(item),
          status: candidate ? candidate.status : item.status,
          checkpointSource: "mock",
        };
      })
      .filter((item) => item.status === "HITL_FLAG");
    return { items, note: null };
  }

  async function submitReviewerDecision(anonToken, decision, reason) {
    const trimmedReason = String(reason || "").trim();
    const reasonError = validateReason(trimmedReason);
    if (reasonError) throw new Error(reasonError);
    const allowed = ["APPROVE", "REVERIFY", "REJECT"];
    if (!allowed.includes(decision)) throw new Error("Invalid reviewer decision.");
    const candidate = candidates.find((item) => item.anonToken === anonToken);
    if (!candidate) throw new Error("Candidate not found in the reviewer queue.");
    if (candidate.status !== "HITL_FLAG") {
      throw new Error("A reviewer decision has already been recorded for this candidate.");
    }
    const nextStatus = { APPROVE: "CLEAN", REVERIFY: "REVERIFY", REJECT: "REJECTED" }[decision];
    candidate.status = nextStatus;
    audit.add({
      actor: "reviewer",
      action: "DECISION",
      anonToken,
      reason: trimmedReason,
      decision,
      source: "mock",
    });
    return { accepted: true, decision, reason: trimmedReason, status: nextStatus };
  }

  async function getAuditLog() {
    return {
      entries: clone(audit.entries),
      note: "Mock mode: actions are remembered for this browser session only.",
    };
  }

  return {
    mode: "mock",
    capabilities: { seed: false, reveal: true, audit: true, replay: true },
    getShortlist,
    lockShortlist,
    revealIdentity,
    getReviewerQueue,
    submitReviewerDecision,
    getAuditLog,
  };
}

export function createHttpEmployerApi({ flavor = "demo", baseUrl = "/api", fetchImpl } = {}) {
  const base = String(baseUrl || "").replace(/\/+$/, "");
  const doFetch = fetchImpl || (typeof fetch !== "undefined" ? fetch.bind(globalThis) : null);
  const isDemo = flavor === "demo";
  const initialAudit = isDemo ? MOCK_AUDIT_SEED : [];
  const audit = createAuditWriter(initialAudit, "local-session");
  // The live /employer/shortlist response always reports locked:false, so remember
  // a successful lock for this browser session.
  let lockedLocally = false;
  let knownLocked = false;

  async function request(path, { method = "GET", body, headers } = {}) {
    if (!doFetch) throw new Error("No fetch implementation is available in this environment.");
    const url = `${base}${path}`;
    let response;
    try {
      response = await doFetch(url, {
        method,
        headers: {
          Accept: "application/json",
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...(headers || {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
    } catch {
      throw new Error(
        `Could not reach the API at ${base || "(same origin)"}. Check VITE_API_BASE_URL and that the backend is running.`,
      );
    }
    const text = await response.text();
    let data = {};
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { detail: text.slice(0, 200) };
      }
    }
    if (!response.ok) {
      const detail = typeof data.detail === "string" ? data.detail : `HTTP ${response.status}`;
      throw new Error(detail);
    }
    return data;
  }

  async function seed() {
    if (!isDemo) throw new Error("Seeding is only available against the /demo API.");
    const raw = await request("/demo/seed", { method: "POST" });
    lockedLocally = false;
    knownLocked = false;
    audit.entries.splice(0, audit.entries.length, ...clone(MOCK_AUDIT_SEED));
    return raw;
  }

  async function getShortlist() {
    const raw = await request(isDemo ? "/demo/shortlist" : "/employer/shortlist");
    const result = normalizeShortlistResponse(raw);
    result.locked = Boolean(result.locked) || lockedLocally;
    knownLocked = result.locked;
    let fallbackUsed = false;
    let providedByApi = 0;

    if (!result.locked) {
      result.candidates = result.candidates.map((candidate) => ({ ...candidate, resumeRank: null }));
      result.resumeBaseline = "none";
      return result;
    }

    result.candidates = result.candidates.map((candidate) => {
      let resumeRank = candidate.resumeRank;
      if (Number.isFinite(resumeRank)) {
        providedByApi += 1;
      } else if (Number.isFinite(SYNTHETIC_RESUME_BASELINE[candidate.anonToken])) {
        resumeRank = SYNTHETIC_RESUME_BASELINE[candidate.anonToken];
        fallbackUsed = true;
      } else {
        resumeRank = null;
      }
      const known = knownCandidate(candidate.anonToken);
      return {
        ...candidate,
        resumeRank,
        rubric: candidate.rubric || (isDemo && known ? clone(known.rubric) : null),
        profile: candidate.profile || (isDemo && known ? known.profile : null),
        resumeSummary: isDemo && known ? known.resumeSummary : null,
      };
    });

    if (providedByApi === result.candidates.length && result.candidates.length > 0) {
      result.resumeBaseline = "api";
    } else if (fallbackUsed) {
      result.resumeBaseline = "synthetic-fallback";
    } else {
      result.resumeBaseline = "none";
    }
    return result;
  }

  async function lockShortlist() {
    const raw = await request(isDemo ? "/demo/lock" : "/employer/lock", { method: "POST" });
    lockedLocally = true;
    knownLocked = true;
    audit.add({
      actor: "employer",
      action: isDemo ? "LOCK_BLIND_SHORTLIST" : "SHORTLIST_LOCKED",
      reason: "Finalized & locked the blind shortlist before identity reveal",
      source: "local-session",
    });
    return { locked: Boolean(raw.locked ?? true) };
  }

  async function revealIdentity(anonToken) {
    if (!knownLocked) {
      throw new Error("Lock the blind shortlist before revealing identities.");
    }
    const raw = isDemo
      ? await request(`/demo/reveal/${encodeURIComponent(anonToken)}`, { method: "POST" })
      : await request("/employer/reveal", { method: "POST", body: { anon_token: anonToken } });
    audit.add({
      actor: "employer",
      action: "IDENTITY_REVEALED",
      anonToken,
      reason: "Post-lock identity reveal from the encrypted vault",
      source: "local-session",
    });
    return {
      anonToken: raw.anon_token || anonToken,
      name: raw.name,
      college: raw.college,
      email: raw.email,
      gpa: raw.gpa || null,
      revealed: true,
    };
  }

  async function getReviewerQueue() {
    const raw = await request(isDemo ? "/demo/reviewer" : "/reviewer/queue");
    const result = normalizeQueueResponse(raw);
    // Live /reviewer/queue can keep returning a paste-flagged candidate after a
    // decision because it filters on paste_flag; only open flagged cases belong here.
    result.items = result.items
      .filter((item) => item.status === "HITL_FLAG")
      .map((item) => enrichSyntheticReplay(item, flavor));
    const fixtureUsed = result.items.some((item) => item.checkpointSource === "demo-fixture");
    const missing = result.items.some((item) => item.checkpointSource === "none");
    if (fixtureUsed) {
      result.note =
        "Replay evidence for synthetic demo tokens is bundled with this frontend; the API does not return checkpoints yet.";
    } else if (missing && result.items.length > 0) {
      result.note =
        "The API did not return checkpoint history for this case, so replay is unavailable.";
    }
    return result;
  }

  async function submitReviewerDecision(anonToken, decision, reason) {
    const trimmedReason = String(reason || "").trim();
    const reasonError = validateReason(trimmedReason);
    if (reasonError) throw new Error(reasonError);
    let raw;
    if (isDemo) {
      const query = new URLSearchParams({ decision, reason: trimmedReason });
      raw = await request(
        `/demo/reviewer/${encodeURIComponent(anonToken)}/decision?${query.toString()}`,
        { method: "POST" },
      );
    } else {
      raw = await request("/reviewer/decision", {
        method: "POST",
        body: { anon_token: anonToken, decision, reason: trimmedReason },
      });
    }
    audit.add({
      actor: "reviewer",
      action: "DECISION",
      anonToken,
      reason: trimmedReason,
      decision,
      source: "local-session",
    });
    return { ...raw, accepted: raw.accepted ?? true };
  }

  async function getAuditLog() {
    if (!isDemo) {
      const raw = await request("/employer/audit");
      return normalizeAuditResponse(raw);
    }
    const note = "Demo API has no audit endpoint: synthetic seed history is shown and your actions are appended in this browser session.";
    return { entries: clone(audit.entries), note };
  }

  return {
    mode: flavor,
    capabilities: { seed: isDemo, reveal: true, audit: false, replay: !isDemo },
    seed,
    getShortlist,
    lockShortlist,
    revealIdentity,
    getReviewerQueue,
    submitReviewerDecision,
    getAuditLog,
  };
}

export function createEmployerApi({ mode = "mock", baseUrl, fetchImpl } = {}) {
  if (mode === "demo" || mode === "live") {
    return createHttpEmployerApi({
      flavor: mode,
      baseUrl: baseUrl ?? resolveApiBaseUrl(),
      fetchImpl,
    });
  }
  return createMockEmployerApi();
}
