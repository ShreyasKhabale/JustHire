import test from "node:test";
import assert from "node:assert/strict";

import {
  TASK_SECONDS,
  buildSubmissionPayload,
  buildVivaPayload,
  parseCsv,
  sanitizeDraft,
  secondsFromDeadline,
} from "./assessmentUtils.js";

test("parseCsv handles quoted commas", () => {
  const parsed = parseCsv('id,name,city\n1,Asha,"Pune, Maharashtra"\n');
  assert.equal(parsed.error, "");
  assert.deepEqual(parsed.rows[0], ["1", "Asha", "Pune, Maharashtra"]);
});

test("parseCsv rejects inconsistent rows", () => {
  const parsed = parseCsv("id,name\n1,Asha,extra\n");
  assert.match(parsed.error, /expected 2/);
});

test("sanitizeDraft rejects malformed local state", () => {
  const draft = sanitizeDraft({
    lang: "xx",
    checks: "bad",
    answers: ["ok"],
    pasteEvents: [{ pasted_chars: -5 }, { pasted_chars: "20", at: "2027-01-01T00:00:00Z" }],
    secondsRemaining: 99999,
  });

  assert.equal(draft.lang, "en");
  assert.deepEqual(draft.checks, [false, false, false]);
  assert.deepEqual(draft.answers, ["", "", ""]);
  assert.equal(draft.pasteEvents[0].pasted_chars, 0);
  assert.equal(draft.pasteEvents[1].pasted_chars, 20);
  assert.equal(draft.secondsRemaining, TASK_SECONDS);
});

test("deadline calculation never returns negative time", () => {
  assert.equal(secondsFromDeadline(Date.now() - 1000), 0);
  assert.equal(secondsFromDeadline(Date.now() + 90000) >= 89, true);
});

test("submission payload contains only paste-size telemetry", () => {
  const payload = buildSubmissionPayload({
    anonToken: "anon-1",
    lang: "en",
    csv: "id,score\n1,10",
    checks: [true, false, true],
    pasteEvents: [{ at: "2027-01-01T00:00:00Z", pasted_chars: 201 }],
    startedAt: "2027-01-01T00:00:00Z",
  });

  assert.equal(payload.anon_token, "anon-1");
  assert.equal(payload.checkpoints.at(-1).pasted_chars, 201);
  assert.equal("text" in payload.checkpoints.at(-1), false);
});

test("viva payload carries server-verifiable start time", () => {
  const payload = buildVivaPayload({
    anonToken: "anon-1",
    submissionId: "sub-1",
    lang: "mr",
    questions: ["Q1"],
    answers: ["Answer"],
    startedAt: "2027-01-01T00:00:00Z",
  });

  assert.equal(payload.submission_id, "sub-1");
  assert.equal(payload.lang_code, "mr");
  assert.equal(payload.started_at, "2027-01-01T00:00:00Z");
});
