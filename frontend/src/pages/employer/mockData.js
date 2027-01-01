/**
 * Synthetic demo data for the Employer & Reviewer Hub.
 * Every name, college, score, rank and activity below is fictional.
 * No real candidate information belongs in this file.
 */

export const SYNTHETIC_RESUME_BASELINE = {
  "CAND-A19F": 3,
  "CAND-B42C": 1,
  "CAND-C87D": 2,
  "CAND-D04E": 4,
};

const CSV_HEADER = "id,name,email,signup_date,city\n";
const CSV_ONE_ROW =
  CSV_HEADER +
  "1, priya sharma , PRIYA@EXAMPLE.COM ,05/01/2024, pune\n";
const CSV_PASTED_BLOCK = `${CSV_HEADER}1, Priya Sharma, priya@example.com, 2024-01-05, Pune
2, Rohan Patil, rohan@example.com, 2024-01-09, Mumbai
3, Aisha Khan, aisha@example.com, 2024-02-14, Pune
4, Vivek Rao, vivek@example.com, 2024-02-21, Nashik
5, Neha Joshi, neha@example.com, 2024-03-02, Kolhapur
6, Arjun Mehta, arjun@example.com, 2024-03-18, Mumbai
`;
const CSV_FINAL =
  CSV_PASTED_BLOCK + "7, Kabir Singh, kabir@example.com, 2024-04-04, Nashik\n";

export const DEMO_REPLAY_CHECKPOINTS = [
  {
    seq: 0,
    label: "Task started",
    content: "",
    pastedChars: 0,
    at: "10:02:11",
    hash: "e3b0c442…b855",
  },
  {
    seq: 1,
    label: "Typed header row",
    content: CSV_HEADER,
    pastedChars: 0,
    at: "10:02:39",
    hash: "7d1c9a02…4f61",
  },
  {
    seq: 2,
    label: "Typed one messy row manually",
    content: CSV_ONE_ROW,
    pastedChars: 0,
    at: "10:03:22",
    hash: "b48e2f17…9c0d",
  },
  {
    seq: 3,
    label: "Paste burst",
    content: CSV_PASTED_BLOCK,
    pastedChars: 238,
    at: "10:03:41",
    hash: "1fa6d3b8…e729",
  },
  {
    seq: 4,
    label: "Minor edit after paste",
    content: CSV_PASTED_BLOCK.replace("Nashik", "Nashik "),
    pastedChars: 0,
    at: "10:04:05",
    hash: "93c07e51…2ab4",
  },
  {
    seq: 5,
    label: "Final snapshot submitted",
    content: CSV_FINAL,
    pastedChars: 0,
    at: "10:04:31",
    hash: "c5f18d60…07de",
  },
];

export const MOCK_CANDIDATES = [
  {
    anonToken: "CAND-A19F",
    score: 92,
    status: "CLEAN",
    pasteFlag: false,
    resumeRank: 3,
    vivaConfidence: 90,
    profile: "Unranked Tier-3 graduate · steady diffs · strong viva",
    resumeSummary: "Tier-3 college · no pedigree keywords · thin résumé",
    rubric: [
      { key: "duplicates", label: "Duplicates removed", score: 20, max: 20 },
      { key: "dates", label: "Date format normalized", score: 20, max: 20 },
      { key: "emails", label: "Emails validated", score: 18, max: 20 },
      { key: "missing", label: "Missing values handled", score: 18, max: 20 },
      { key: "names", label: "Name formatting", score: 16, max: 20 },
    ],
    identity: {
      name: "Aarav More",
      college: "Unranked Tier-3 College",
      email: "aarav@example.com",
      gpa: "7.4 (synthetic)",
    },
  },
  {
    anonToken: "CAND-B42C",
    score: 54,
    status: "CLEAN",
    pasteFlag: false,
    resumeRank: 1,
    vivaConfidence: 58,
    profile: "Elite-campus graduate · strong résumé keywords · weak task logic",
    resumeSummary: "Elite campus · strong keyword match · high GPA",
    rubric: [
      { key: "duplicates", label: "Duplicates removed", score: 20, max: 20 },
      { key: "dates", label: "Date format normalized", score: 6, max: 20 },
      { key: "emails", label: "Emails validated", score: 14, max: 20 },
      { key: "missing", label: "Missing values handled", score: 8, max: 20 },
      { key: "names", label: "Name formatting", score: 6, max: 20 },
    ],
    identity: {
      name: "Bhavya Shah",
      college: "Elite Campus Institute",
      email: "bhavya@example.com",
      gpa: "9.1 (synthetic)",
    },
  },
  {
    anonToken: "CAND-C87D",
    score: 48,
    status: "HITL_FLAG",
    pasteFlag: true,
    resumeRank: 2,
    vivaConfidence: 20,
    profile: "Paste burst · no prior edits · viva did not explain the diff",
    resumeSummary: "Tier-2 city college · polished résumé keywords",
    rubric: [
      { key: "duplicates", label: "Duplicates removed", score: 20, max: 20 },
      { key: "dates", label: "Date format normalized", score: 8, max: 20 },
      { key: "emails", label: "Emails validated", score: 10, max: 20 },
      { key: "missing", label: "Missing values handled", score: 4, max: 20 },
      { key: "names", label: "Name formatting", score: 6, max: 20 },
    ],
    identity: {
      name: "Chirag Patil",
      college: "Demo City College",
      email: "chirag@example.com",
      gpa: "8.2 (synthetic)",
    },
  },
  {
    anonToken: "CAND-D04E",
    score: 81,
    status: "CLEAN",
    pasteFlag: false,
    resumeRank: 4,
    vivaConfidence: 84,
    profile: "Tier-2 graduate · offline draft recovered after a 2G drop",
    resumeSummary: "Tier-2 district college · limited keywords",
    rubric: [
      { key: "duplicates", label: "Duplicates removed", score: 18, max: 20 },
      { key: "dates", label: "Date format normalized", score: 14, max: 20 },
      { key: "emails", label: "Emails validated", score: 18, max: 20 },
      { key: "missing", label: "Missing values handled", score: 15, max: 20 },
      { key: "names", label: "Name formatting", score: 16, max: 20 },
    ],
    identity: {
      name: "Diya Rao",
      college: "Demo District College",
      email: "diya@example.com",
      gpa: "7.9 (synthetic)",
    },
  },
];

export const MOCK_REVIEW_QUEUE = [
  {
    anonToken: "CAND-C87D",
    score: 48,
    status: "HITL_FLAG",
    pasteFlag: true,
    viva: {
      question:
        "Your final CSV appeared after one paste without earlier edits. Which rows changed, and how did you verify them?",
      answer: "I cannot explain the key change.",
      verdict: "FLAGGED",
    },
    checkpoints: DEMO_REPLAY_CHECKPOINTS,
    flagReasons: [
      "Single paste insertion of 238 characters crossed the 200-character demo threshold.",
      "No incremental edits were recorded before the paste burst.",
      "Viva reply did not explain the changed rows.",
    ],
  },
];

export const MOCK_AUDIT_SEED = [
  {
    id: "aud-001",
    at: "2026-12-30T09:41:02+05:30",
    actor: "system",
    action: "DEMO_SEEDED",
    anonToken: null,
    reason: "4 synthetic candidates seeded · zero real PII",
    source: "seed",
  },
  {
    id: "aud-002",
    at: "2026-12-30T09:52:18+05:30",
    actor: "candidate",
    action: "SUBMITTED",
    anonToken: "CAND-A19F",
    reason: "Cleaned CSV scored 92 · steady incremental edits",
    source: "seed",
  },
  {
    id: "aud-003",
    at: "2026-12-30T09:52:40+05:30",
    actor: "candidate",
    action: "SUBMITTED",
    anonToken: "CAND-D04E",
    reason: "Cleaned CSV scored 81 · offline draft synced after a 2G drop",
    source: "seed",
  },
  {
    id: "aud-004",
    at: "2026-12-30T09:53:05+05:30",
    actor: "candidate",
    action: "SUBMITTED",
    anonToken: "CAND-B42C",
    reason: "Cleaned CSV scored 54 · no paste burst",
    source: "seed",
  },
  {
    id: "aud-005",
    at: "2026-12-30T09:54:12+05:30",
    actor: "candidate",
    action: "SUBMITTED",
    anonToken: "CAND-C87D",
    reason: "Cleaned CSV scored 48 · paste burst of 238 characters detected",
    source: "seed",
  },
  {
    id: "aud-006",
    at: "2026-12-30T09:55:01+05:30",
    actor: "candidate",
    action: "VIVA_COMPLETED",
    anonToken: "CAND-C87D",
    reason: "Viva verdict FLAGGED · reply did not explain the changed rows",
    source: "seed",
  },
  {
    id: "aud-007",
    at: "2026-12-30T09:55:01+05:30",
    actor: "system",
    action: "HITL_QUEUED",
    anonToken: "CAND-C87D",
    reason: "Routed to human reviewer queue · no automatic rejection",
    source: "seed",
  },
];

export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}
