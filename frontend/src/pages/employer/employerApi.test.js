import test from "node:test";
import assert from "node:assert/strict";
import {
  createEmployerApi,
  createHttpEmployerApi,
  createMockEmployerApi,
  getInitialSourceMode,
} from "./employerApi.js";
import { DEMO_REPLAY_CHECKPOINTS, MOCK_AUDIT_SEED } from "./mockData.js";

function response(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return typeof body === "string" ? body : JSON.stringify(body);
    },
  };
}

function fakeFetch(handler) {
  const calls = [];
  const fn = async (url, options = {}) => {
    const call = {
      url,
      method: options.method || "GET",
      body: options.body ? JSON.parse(options.body) : null,
    };
    calls.push(call);
    return handler(call, calls.length);
  };
  fn.calls = calls;
  return fn;
}

test("mock API hides identities and resume ranks before lock", async () => {
  const api = createMockEmployerApi();
  const before = await api.getShortlist();

  assert.equal(before.locked, false);
  assert.equal(before.disclaimer, "Simulated Shortlist (Synthetic Data)");
  assert.deepEqual(
    before.candidates.map((candidate) => [candidate.anonToken, candidate.blindRank, candidate.score, candidate.status]),
    [
      ["CAND-A19F", 1, 92, "CLEAN"],
      ["CAND-D04E", 2, 81, "CLEAN"],
      ["CAND-B42C", 3, 54, "CLEAN"],
      ["CAND-C87D", 4, 48, "HITL_FLAG"],
    ],
  );
  assert.ok(before.candidates.every((candidate) => candidate.resumeRank === null));
  assert.ok(before.candidates.every((candidate) => candidate.profile === undefined));
  assert.ok(before.candidates.every((candidate) => candidate.identity === undefined && candidate.name === undefined));

  await assert.rejects(() => api.revealIdentity("CAND-A19F"), /lock the blind shortlist/i);

  const audit = await api.getAuditLog();
  assert.ok(audit.entries.some((entry) => entry.action === "HITL_QUEUED"));
  assert.ok(!audit.entries.some((entry) => entry.action === "IDENTITY_REVEALED"));
});

test("mock API locks, reveals, and appends audit entries", async () => {
  const api = createMockEmployerApi();
  const result = await api.lockShortlist();
  assert.deepEqual(result, { locked: true });

  const afterLock = await api.getShortlist();
  assert.equal(afterLock.locked, true);
  assert.equal(afterLock.resumeBaseline, "mock");
  const byToken = Object.fromEntries(afterLock.candidates.map((candidate) => [candidate.anonToken, candidate]));
  assert.equal(byToken["CAND-A19F"].resumeRank, 3);
  assert.equal(byToken["CAND-B42C"].resumeRank, 1);
  assert.equal(byToken["CAND-C87D"].resumeRank, 2);
  assert.equal(byToken["CAND-D04E"].resumeRank, 4);
  assert.match(byToken["CAND-A19F"].profile, /Tier-3/);

  const identity = await api.revealIdentity("CAND-A19F");
  assert.equal(identity.name, "Aarav More");
  assert.equal(identity.college, "Unranked Tier-3 College");

  const audit = (await api.getAuditLog()).entries;
  assert.ok(audit.some((entry) => entry.action === "LOCK_BLIND_SHORTLIST" && entry.actor === "employer"));
  assert.ok(
    audit.some(
      (entry) => entry.action === "IDENTITY_REVEALED" && entry.anonToken === "CAND-A19F" && entry.actor === "employer",
    ),
  );
});

test("mock reviewer flow validates reason, records decision, and clears queue", async () => {
  const api = createMockEmployerApi();
  const queue = await api.getReviewerQueue();
  assert.deepEqual(queue.items.map((item) => item.anonToken), ["CAND-C87D"]);
  assert.equal(queue.items[0].checkpoints.length, DEMO_REPLAY_CHECKPOINTS.length);
  assert.equal(queue.items[0].viva.verdict, "FLAGGED");
  assert.ok(queue.items[0].flagReasons.length >= 3);

  await assert.rejects(() => api.submitReviewerDecision("CAND-C87D", "APPROVE", "   "), /required/i);
  await assert.rejects(() => api.submitReviewerDecision("CAND-C87D", "APPROVE", "short"), /at least 8/i);
  await assert.rejects(() => api.submitReviewerDecision("CAND-C87D", "MAYBE", "long enough reason"), /invalid/i);

  const decided = await api.submitReviewerDecision(
    "CAND-C87D",
    "APPROVE",
    "Candidate explained the rows after re-check; approve with note.",
  );
  assert.equal(decided.accepted, true);
  assert.equal(decided.status, "CLEAN");

  const afterQueue = await api.getReviewerQueue();
  assert.equal(afterQueue.items.length, 0);

  const shortlist = await api.getShortlist();
  assert.equal(shortlist.candidates.find((candidate) => candidate.anonToken === "CAND-C87D").status, "CLEAN");

  const auditEntry = (await api.getAuditLog()).entries.find((entry) => entry.action === "DECISION");
  assert.equal(auditEntry.actor, "reviewer");
  assert.equal(auditEntry.decision, "APPROVE");
  assert.equal(auditEntry.anonToken, "CAND-C87D");
  assert.match(auditEntry.reason, /explained the rows/);

  await assert.rejects(
    () => api.submitReviewerDecision("CAND-C87D", "REJECT", "Already decided so reject again."),
    /already been recorded/i,
  );
});

test("mock API instances are isolated", async () => {
  const first = createMockEmployerApi();
  const second = createMockEmployerApi();
  await first.submitReviewerDecision("CAND-C87D", "REJECT", "Synthetic evidence insufficient for approval.");
  assert.equal((await first.getReviewerQueue()).items.length, 0);
  assert.equal((await second.getReviewerQueue()).items.length, 1);
  assert.equal((await second.getShortlist()).locked, false);
});

test("source mode defaults safely from env", () => {
  assert.equal(getInitialSourceMode({}), "live");
  assert.equal(getInitialSourceMode({ VITE_EMPLOYER_DATA_MODE: "live" }), "live");
  assert.equal(getInitialSourceMode({ VITE_EMPLOYER_DATA_MODE: "nonsense" }), "mock");
  assert.equal(createEmployerApi({ mode: "unknown" }).mode, "mock");
});

test("demo HTTP adapter calls /demo endpoints and normalizes responses", async () => {
  let locked = false;
  const fetchImpl = fakeFetch(({ url, method }) => {
    if (url === "http://api.test/demo/shortlist") {
      return response({
        disclaimer: "Simulated Shortlist (Synthetic Data)",
        locked,
        candidates: [
          { anon_token: "CAND-A19F", blind_rank: 1, score: 92, status: "CLEAN", resume_rank: null },
          { anon_token: "CAND-C87D", blind_rank: 4, score: 48, status: "HITL_FLAG", resume_rank: null },
        ],
      });
    }
    if (url === "http://api.test/demo/lock" && method === "POST") {
      locked = true;
      return response({ locked: true });
    }
    if (url === "http://api.test/demo/reviewer") {
      return response({
        items: [
          {
            anon_token: "CAND-C87D",
            score: 48,
            paste_flag: 1,
            state: "HITL_FLAG",
            question: "Explain the pasted rows.",
            answer: "I cannot explain the key change.",
            verdict: "FLAGGED",
          },
        ],
      });
    }
    if (url.startsWith("http://api.test/demo/reveal/CAND-A19F") && method === "POST") {
      return response({
        anon_token: "CAND-A19F",
        name: "Aarav More",
        college: "Unranked Tier-3 College",
        email: "aarav@example.com",
      });
    }
    if (url.startsWith("http://api.test/demo/reviewer/CAND-C87D/decision") && method === "POST") {
      return response({ anon_token: "CAND-C87D", decision: "APPROVE", reason: "ok" });
    }
    if (url === "http://api.test/demo/seed" && method === "POST") {
      locked = false;
      return response({ seeded: true, candidates: 4 });
    }
    return response({ detail: `Unexpected ${method} ${url}` }, 404);
  });

  const api = createHttpEmployerApi({ flavor: "demo", baseUrl: "http://api.test/", fetchImpl });

  const before = await api.getShortlist();
  assert.equal(before.locked, false);
  assert.equal(before.candidates[0].resumeRank, null);

  await assert.rejects(() => api.revealIdentity("CAND-A19F"), /lock/i);
  assert.equal(fetchImpl.calls.filter((call) => call.url.includes("/demo/reveal/")).length, 0);

  await api.lockShortlist();
  const lockCall = fetchImpl.calls.find((call) => call.url === "http://api.test/demo/lock");
  assert.equal(lockCall.method, "POST");

  const after = await api.getShortlist();
  assert.equal(after.locked, true);
  assert.equal(after.resumeBaseline, "synthetic-fallback");
  assert.equal(after.candidates.find((candidate) => candidate.anonToken === "CAND-A19F").resumeRank, 3);
  assert.equal(after.candidates.find((candidate) => candidate.anonToken === "CAND-C87D").resumeRank, 2);

  const identity = await api.revealIdentity("CAND-A19F");
  assert.equal(identity.name, "Aarav More");
  assert.equal(fetchImpl.calls.find((call) => call.url.includes("/demo/reveal/")).method, "POST");

  const queue = await api.getReviewerQueue();
  assert.equal(queue.items.length, 1);
  assert.equal(queue.items[0].checkpointSource, "demo-fixture");
  assert.equal(queue.items[0].checkpoints.length, DEMO_REPLAY_CHECKPOINTS.length);
  assert.equal(queue.items[0].viva.question, "Explain the pasted rows.");

  const decision = await api.submitReviewerDecision("CAND-C87D", "APPROVE", "Evidence is sufficient to approve.");
  assert.equal(decision.decision, "APPROVE");
  const decisionCall = fetchImpl.calls.find((call) => call.url.includes("/demo/reviewer/CAND-C87D/decision"));
  assert.equal(decisionCall.method, "POST");
  assert.match(decisionCall.url, /decision=APPROVE/);
  assert.match(decisionCall.url, /reason=Evidence\+is\+sufficient\+to\+approve\./);

  const auditBeforeSeed = await api.getAuditLog();
  assert.ok(auditBeforeSeed.entries.some((entry) => entry.source === "seed"));
  assert.ok(auditBeforeSeed.entries.some((entry) => entry.action === "LOCK_BLIND_SHORTLIST" && entry.source === "local-session"));
  assert.ok(auditBeforeSeed.entries.some((entry) => entry.action === "IDENTITY_REVEALED" && entry.source === "local-session"));
  assert.ok(auditBeforeSeed.entries.some((entry) => entry.action === "DECISION" && entry.decision === "APPROVE"));

  const seeded = await api.seed();
  assert.equal(seeded.seeded, true);

  const reset = await api.getShortlist();
  assert.equal(reset.locked, false);
  const resetAudit = await api.getAuditLog();
  assert.equal(resetAudit.entries.length, MOCK_AUDIT_SEED.length);
  assert.ok(!resetAudit.entries.some((entry) => entry.action === "LOCK_BLIND_SHORTLIST" && entry.source === "local-session"));
});

test("live HTTP adapter never injects demo replay evidence for synthetic-looking tokens", async () => {
  const fetchImpl = fakeFetch(({ url }) => {
    if (url === "http://api.test/reviewer/queue") {
      return response({
        items: [
          {
            anon_token: "CAND-C87D",
            score: 48,
            paste_flag: true,
            state: "VIVA_FLAGGED",
          },
        ],
      });
    }
    return response({ locked: false, candidates: [] });
  });

  const api = createHttpEmployerApi({ flavor: "live", baseUrl: "http://api.test", fetchImpl });
  const queue = await api.getReviewerQueue();

  assert.equal(queue.items.length, 1);
  assert.equal(queue.items[0].checkpointSource, "none");
  assert.equal(queue.items[0].checkpoints.length, 0);
  assert.equal(queue.items[0].viva.question, null);
  assert.ok(!queue.items[0].flagReasons.some((reason) => /238|demo/i.test(reason)));
});

test("live HTTP adapter handles /employer and /reviewer schemas", async () => {
  let decided = false;
  const fetchImpl = fakeFetch(({ url, method, body }) => {
    if (url === "http://api.test/employer/shortlist") {
      return response({
        locked: false,
        candidates: [
          { anon_token: "CAND-77AA", blind_score: 88, paste_flag: false },
          { anon_token: "CAND-11BB", blind_score: 61, paste_flag: true },
        ],
      });
    }
    if (url === "http://api.test/employer/lock" && method === "POST") {
      return response({ locked: true });
    }
    if (url === "http://api.test/employer/reveal" && method === "POST") {
      assert.deepEqual(body, { anon_token: "CAND-77AA" });
      return response({ anon_token: "CAND-77AA", name: "Synthetic Name", college: "Synthetic College", email: "x@example.com" });
    }
    if (url === "http://api.test/reviewer/queue") {
      return response({
        items: [
          {
            anon_token: "CAND-11BB",
            score: 61,
            paste_flag: 1,
            state: decided ? "VIVA_CLEAN" : "VIVA_FLAGGED",
          },
        ],
      });
    }
    if (url === "http://api.test/reviewer/decision" && method === "POST") {
      decided = true;
      assert.deepEqual(body, {
        anon_token: "CAND-11BB",
        decision: "APPROVE",
        reason: "Human reviewer approved after checking evidence.",
      });
      return response({ accepted: true, decision: "APPROVE", reason: body.reason });
    }
    if (url === "http://api.test/employer/audit") {
      return response({
        entries: [
          { id: 1, actor: "employer", action: "SHORTLIST_LOCKED", created_at: new Date().toISOString(), source: "backend" },
          { id: 2, actor: "employer", action: "IDENTITY_REVEALED", anon_token: "CAND-77AA", created_at: new Date().toISOString(), source: "backend" },
          { id: 3, actor: "reviewer", action: "DECISION", anon_token: "CAND-11BB", decision: "APPROVE", reason: "Human reviewer approved after checking evidence.", created_at: new Date().toISOString(), source: "backend" },
        ],
      });
    }
    return response({ detail: `Unexpected ${method} ${url}` }, 404);
  });

  const api = createHttpEmployerApi({ flavor: "live", baseUrl: "http://api.test", fetchImpl });

  const before = await api.getShortlist();
  assert.equal(before.locked, false);
  assert.deepEqual(
    before.candidates.map((candidate) => [candidate.anonToken, candidate.blindRank, candidate.score, candidate.status]),
    [
      ["CAND-77AA", 1, 88, "CLEAN"],
      ["CAND-11BB", 2, 61, "CLEAN"],
    ],
  );
  assert.equal(before.candidates[0].resumeRank, null);

  await api.lockShortlist();
  const after = await api.getShortlist();
  assert.equal(after.locked, true, "live response always says locked:false; adapter remembers the session lock");
  assert.equal(after.resumeBaseline, "none");
  assert.equal(after.candidates[0].resumeRank, null);

  const identity = await api.revealIdentity("CAND-77AA");
  assert.equal(identity.name, "Synthetic Name");

  const queue = await api.getReviewerQueue();
  assert.equal(queue.items.length, 1);
  assert.equal(queue.items[0].status, "HITL_FLAG");
  assert.equal(queue.items[0].checkpointSource, "none");
  assert.equal(queue.items[0].checkpoints.length, 0);
  assert.ok(queue.items[0].flagReasons.length >= 1);
  assert.match(queue.note, /did not return checkpoint history/i);

  const decision = await api.submitReviewerDecision(
    "CAND-11BB",
    "APPROVE",
    "Human reviewer approved after checking evidence.",
  );
  assert.equal(decision.accepted, true);
  const postDecisionQueue = await api.getReviewerQueue();
  assert.equal(postDecisionQueue.items.length, 0, "decided cases disappear even when the backend still returns them");

  const audit = await api.getAuditLog();
  assert.equal(audit.entries.length, 3);
  assert.ok(audit.entries.every((entry) => entry.source === "backend"));
  assert.ok(audit.entries.some((entry) => entry.action === "DECISION" && entry.decision === "APPROVE"));
  await assert.rejects(() => api.seed(), /only available/i);
});

test("HTTP adapter surfaces API errors and network failures clearly", async () => {
  const errorFetch = fakeFetch(() => response({ detail: "Identity can only be revealed after shortlist lock" }, 403));
  const api = createHttpEmployerApi({ flavor: "demo", baseUrl: "http://api.test", fetchImpl: errorFetch });
  await assert.rejects(() => api.getShortlist(), /Identity can only be revealed after shortlist lock/);
  await assert.rejects(() => api.revealIdentity("CAND-A19F"), /lock the blind shortlist/i);

  const offlineFetch = async () => {
    throw new TypeError("fetch failed");
  };
  const offline = createHttpEmployerApi({ flavor: "live", baseUrl: "http://api.test", fetchImpl: offlineFetch });
  await assert.rejects(() => offline.getShortlist(), /Could not reach the API at http:\/\/api\.test/);

  const badJsonFetch = fakeFetch(() => response("not-json", 500));
  const badJson = createHttpEmployerApi({ flavor: "live", baseUrl: "http://api.test", fetchImpl: badJsonFetch });
  await assert.rejects(() => badJson.getShortlist(), /not-json/);
});
