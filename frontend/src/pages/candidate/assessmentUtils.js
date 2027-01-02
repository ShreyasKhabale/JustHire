export const TASK_ID = "FH-4";
export const TASK_SECONDS = 25 * 60;
export const VIVA_SECONDS = 90;

export function parseCsv(text) {
  if (typeof text !== "string" || text.trim() === "") {
    return { headers: [], rows: [], error: "CSV is empty." };
  }

  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"') {
      if (quoted && next === '"') {
        cell += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
      continue;
    }

    if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
      continue;
    }

    if (char === "\n" && !quoted) {
      row.push(cell);
      cell = "";
      rows.push(row);
      row = [];
      continue;
    }

    if (char !== "\r") cell += char;
  }

  if (quoted) return { headers: [], rows: [], error: "CSV contains an unfinished quoted field." };

  row.push(cell);
  if (row.length > 1 || row[0] !== "") rows.push(row);

  if (rows.length < 1) return { headers: [], rows: [], error: "CSV has no header row." };

  const headers = rows[0].map(value => value.trim());
  const width = headers.length;
  if (!width || headers.some(header => !header)) {
    return { headers: [], rows: [], error: "CSV headers cannot be empty." };
  }

  const invalidRow = rows.slice(1).findIndex(candidate => candidate.length !== width);
  if (invalidRow >= 0) {
    return {
      headers,
      rows: [],
      error: `CSV row ${invalidRow + 2} has ${rows[invalidRow + 1].length} columns; expected ${width}.`,
    };
  }

  return {
    headers,
    rows: rows.slice(1),
    error: "",
  };
}

export function previewCsv(text, maxRows = 6) {
  const parsed = parseCsv(text);
  return {
    ...parsed,
    rows: parsed.rows.slice(0, maxRows),
  };
}

export function sanitizeDraft(value) {
  if (!value || typeof value !== "object") return null;

  const lang = ["en", "hi", "mr"].includes(value.lang) ? value.lang : "en";
  const checks = Array.isArray(value.checks) && value.checks.length === 3
    ? value.checks.map(Boolean)
    : [false, false, false];
  const answers = Array.isArray(value.answers) && value.answers.length === 3
    ? value.answers.map(answer => typeof answer === "string" ? answer : "")
    : ["", "", ""];
  const pasteEvents = Array.isArray(value.pasteEvents)
    ? value.pasteEvents
        .filter(event => event && Number.isFinite(Number(event.pasted_chars)))
        .map(event => ({
          at: typeof event.at === "string" ? event.at : new Date().toISOString(),
          pasted_chars: Math.max(0, Math.floor(Number(event.pasted_chars))),
        }))
    : [];

  const secondsRemaining = Number.isFinite(Number(value.secondsRemaining))
    ? Math.max(0, Math.min(TASK_SECONDS, Math.floor(Number(value.secondsRemaining))))
    : TASK_SECONDS;

  const anonToken = typeof value.anonToken === "string" && value.anonToken
    ? value.anonToken
    : null;

  return {
    lang,
    csv: typeof value.csv === "string" && value.csv ? value.csv : "",
    checks,
    answers,
    pasted: typeof value.pasted === "string" ? value.pasted : "",
    pasteEvents,
    secondsRemaining,
    deadlineAt: typeof value.deadlineAt === "number" ? value.deadlineAt : null,
    running: Boolean(value.running && value.deadlineAt),
    startedAt: typeof value.startedAt === "string" ? value.startedAt : null,
    anonToken,
    sessionSecret: typeof value.sessionSecret === "string" ? value.sessionSecret : null,
    taskSubmitted: Boolean(value.taskSubmitted),
    submissionId: typeof value.submissionId === "string" ? value.submissionId : null,
    vivaQuestions: Array.isArray(value.vivaQuestions) ? value.vivaQuestions.filter(q => typeof q === "string").slice(0, 3) : [],
    vivaStartedAt: typeof value.vivaStartedAt === "string" ? value.vivaStartedAt : null,
    vivaDeadlineAt: typeof value.vivaDeadlineAt === "number" ? value.vivaDeadlineAt : null,
    submitted: Boolean(value.submitted),
    submissionStatus: typeof value.submissionStatus === "string" ? value.submissionStatus : "",
  };
}

export function getInitialDraft(storageKey, fallbackCsv) {
  try {
    const raw = window.localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : null;
    const draft = sanitizeDraft(parsed);
    return draft || sanitizeDraft({
      lang: "en",
      csv: fallbackCsv,
      checks: [false, false, false],
      answers: ["", "", ""],
      secondsRemaining: TASK_SECONDS,
    });
  } catch {
    return sanitizeDraft({
      lang: "en",
      csv: fallbackCsv,
      checks: [false, false, false],
      answers: ["", "", ""],
      secondsRemaining: TASK_SECONDS,
    });
  }
}

export function saveDraft(storageKey, draft) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function buildSubmissionPayload({
  anonToken,
  lang,
  csv,
  checks,
  pasteEvents,
  startedAt,
}) {
  return {
    anon_token: anonToken,
    task_id: TASK_ID,
    lang_code: lang,
    task_artifact: { csv },
    checkpoints: [
      ...checks.map((completed, index) => ({
        checkpoint: index + 1,
        completed,
        pasted_chars: 0,
      })),
      ...pasteEvents.map(event => ({
        checkpoint: "paste",
        at: event.at,
        pasted_chars: event.pasted_chars,
      })),
    ],
    started_at: startedAt,
    submitted_at: new Date().toISOString(),
  };
}

export function buildVivaPayload({
  anonToken,
  submissionId,
  lang,
  questions,
  answers,
  startedAt,
}) {
  return {
    anon_token: anonToken,
    submission_id: submissionId,
    task_id: TASK_ID,
    lang_code: lang,
    questions,
    answers,
    started_at: startedAt,
    submitted_at: new Date().toISOString(),
  };
}

export function secondsFromDeadline(deadlineAt, now = Date.now()) {
  if (!Number.isFinite(deadlineAt)) return 0;
  return Math.max(0, Math.ceil((deadlineAt - now) / 1000));
}
