import test from "node:test";
import assert from "node:assert/strict";
import {
  DECISION_OPTIONS,
  buildRankShiftRows,
  decisionLabel,
  diffLines,
  formatAction,
  normalizeQueueResponse,
  normalizeShortlistResponse,
  rankMovement,
  replaySnapshot,
  replayStats,
  sortAuditNewestFirst,
  statusMeta,
  validateReason,
} from "./employerUtils.js";
import { DEMO_REPLAY_CHECKPOINTS, MOCK_CANDIDATES } from "./mockData.js";

test("statusMeta handles clean, flagged and viva-flagged states", () => {
  assert.deepEqual(statusMeta("CLEAN"), { label: "CLEAN", tone: "clean" });
  assert.deepEqual(statusMeta("HITL_FLAG"), { label: "HITL FLAG", tone: "flag" });
  assert.deepEqual(statusMeta("viva_flagged"), { label: "HITL FLAG", tone: "flag" });
  assert.deepEqual(statusMeta("REJECTED"), { label: "REJECTED", tone: "rejected" });
  assert.deepEqual(statusMeta(""), { label: "UNKNOWN", tone: "neutral" });
});

test("validateReason requires a meaningful written reason", () => {
  assert.match(validateReason("   "), /required/i);
  assert.match(validateReason("too"), /at least 8/i);
  assert.equal(validateReason("Evidence supports approval"), null);
});

test("decision labels cover backend decisions", () => {
  assert.deepEqual(
    DECISION_OPTIONS.map((option) => option.value),
    ["APPROVE", "REVERIFY", "REJECT"],
  );
  assert.equal(decisionLabel("approve"), "Approve");
  assert.equal(decisionLabel("REVERIFY"), "Re-Verify");
});

test("diffLines reports added, removed and unchanged lines", () => {
  assert.deepEqual(diffLines("a\nb", "a\nc"), [
    { type: "same", text: "a" },
    { type: "removed", text: "b" },
    { type: "added", text: "c" },
  ]);
  assert.deepEqual(diffLines("", "first"), [{ type: "added", text: "first" }]);
});

test("replaySnapshot identifies the paste-burst checkpoint", () => {
  const snapshot = replaySnapshot(DEMO_REPLAY_CHECKPOINTS, 3);
  assert.equal(snapshot.index, 3);
  assert.equal(snapshot.count, 6);
  assert.equal(snapshot.isPasteStep, true);
  assert.equal(snapshot.checkpoint.pastedChars, 238);
  assert.ok(snapshot.addedLines >= 5);
  assert.ok(snapshot.deltaChars > 200);
  assert.equal(snapshot.previous.pastedChars, 0);
});

test("replaySnapshot clamps out-of-range indexes and handles empty input", () => {
  const high = replaySnapshot(DEMO_REPLAY_CHECKPOINTS, 999);
  assert.equal(high.index, 5);
  assert.equal(high.checkpoint.label, "Final snapshot submitted");
  const low = replaySnapshot(DEMO_REPLAY_CHECKPOINTS, -4);
  assert.equal(low.index, 0);
  assert.equal(low.isPasteStep, false);
  const empty = replaySnapshot([], 0);
  assert.equal(empty.count, 0);
  assert.equal(empty.checkpoint, null);
});

test("replayStats summarises edits and paste bursts", () => {
  const stats = replayStats(DEMO_REPLAY_CHECKPOINTS);
  assert.equal(stats.steps, 6);
  assert.equal(stats.pasteEvents, 1);
  assert.equal(stats.flaggedEvents, 1);
  assert.equal(stats.largestPaste, 238);
  assert.equal(stats.edits, 4);
});

test("rankMovement compares resume and blind ranks and holds flagged cases", () => {
  assert.deepEqual(rankMovement(3, 1, "CLEAN"), { label: "Up 2", tone: "up" });
  assert.deepEqual(rankMovement(1, 3, "CLEAN"), { label: "Down 2", tone: "down" });
  assert.deepEqual(rankMovement(2, 2, "CLEAN"), { label: "No change", tone: "neutral" });
  assert.deepEqual(rankMovement(2, 4, "HITL_FLAG"), { label: "Held for review", tone: "flag" });
  assert.deepEqual(rankMovement(null, 1, "CLEAN"), { label: "Baseline unavailable", tone: "neutral" });
});

test("mock candidate rubric totals equal their declared scores", () => {
  for (const candidate of MOCK_CANDIDATES) {
    const total = candidate.rubric.reduce((sum, check) => sum + check.score, 0);
    assert.equal(total, candidate.score, candidate.anonToken);
  }
});

test("normalizeShortlistResponse sorts demo rows by blind rank and keeps hidden fields null", () => {
  const result = normalizeShortlistResponse({
    disclaimer: "Simulated Shortlist (Synthetic Data)",
    locked: false,
    candidates: [
      { anon_token: "CAND-D04E", blind_rank: 2, score: 81, status: "CLEAN", resume_rank: null },
      { anon_token: "CAND-A19F", blind_rank: 1, score: 92, status: "CLEAN", resume_rank: null },
    ],
  });
  assert.equal(result.locked, false);
  assert.deepEqual(
    result.candidates.map((candidate) => [candidate.anonToken, candidate.blindRank, candidate.resumeRank]),
    [
      ["CAND-A19F", 1, null],
      ["CAND-D04E", 2, null],
    ],
  );
});

test("normalizeShortlistResponse derives missing blind ranks from score (live API)", () => {
  const result = normalizeShortlistResponse({
    locked: false,
    candidates: [
      { anon_token: "CAND-X", blind_score: 50, paste_flag: true },
      { anon_token: "CAND-Y", blind_score: 80, paste_flag: false },
    ],
  });
  assert.deepEqual(
    result.candidates.map((candidate) => [candidate.anonToken, candidate.blindRank, candidate.score, candidate.status]),
    [
      ["CAND-Y", 1, 80, "CLEAN"],
      ["CAND-X", 2, 50, "CLEAN"],
    ],
  );
  assert.equal(result.candidates[1].pasteFlag, true);
});

test("normalizeQueueResponse normalises viva-flagged live rows", () => {
  const result = normalizeQueueResponse({
    items: [{ anon_token: "CAND-Z", score: 40, paste_flag: true, state: "VIVA_FLAGGED" }],
  });
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].status, "HITL_FLAG");
  assert.equal(result.items[0].viva.verdict, null);
  assert.equal(result.items[0].pasteFlag, true);
});

test("buildRankShiftRows orders resume and blind lists independently", () => {
  const rows = [
    { anonToken: "A", blindRank: 1, resumeRank: 3, status: "CLEAN" },
    { anonToken: "B", blindRank: 3, resumeRank: 1, status: "CLEAN" },
    { anonToken: "C", blindRank: 2, resumeRank: null, status: "CLEAN" },
  ];
  const { blindRows, resumeRows } = buildRankShiftRows(rows);
  assert.deepEqual(blindRows.map((row) => row.anonToken), ["A", "C", "B"]);
  assert.deepEqual(resumeRows.map((row) => row.anonToken), ["B", "A"]);
});

test("audit helpers format actions and sort newest first", () => {
  assert.equal(formatAction("LOCK_BLIND_SHORTLIST"), "Lock Blind Shortlist");
  const sorted = sortAuditNewestFirst([
    { id: "1", at: "2026-12-30T09:00:00+05:30" },
    { id: "2", at: "2026-12-30T10:00:00+05:30" },
  ]);
  assert.deepEqual(sorted.map((entry) => entry.id), ["2", "1"]);
});
