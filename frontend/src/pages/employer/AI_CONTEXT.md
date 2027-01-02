# AI Context — Employer & Reviewer Hub (`frontend/src/pages/employer/`)

> Feed this file to an AI coding assistant before changing anything in this folder.
> It explains what exists, how data flows, which backend gaps are papered over, and what must not be broken.

## 1. What this folder is

Suyog's Round 2 frontend scope for JustHire: the **Employer & Reviewer Hub**, containing five screens/features:

1. **Blind shortlist board** — anonymous candidates ranked by task evidence, with an explicit synthetic-data disclaimer.
2. **Lock & reveal** — the employer locks the shortlist first; identities come from a separate reveal action afterwards.
3. **Résumé comparison** — a split-screen "résumé-first baseline vs blind skill-first ranking" view that stays locked until the shortlist is locked.
4. **Reviewer queue with replay slider** — paste-flagged candidates routed to human review (`HITL_FLAG`), with a checkpoint replay/diff slider and a mandatory written-reason decision form (`APPROVE` / `REVERIFY` / `REJECT`).
5. **Audit log view** — filterable, searchable, newest-first table of sensitive actions.

Out of scope (do not add here unless explicitly asked): bias charts, Task Studio, candidate pages, PoW/verify pages, Ed25519 proof UI.

Everything is self-contained in this folder. It is written to sit on `main` (which currently has no `frontend/` scaffold), so it imports only React + its own files. It does not use a router; the host app mounts `EmployerApp`.

## 2. File map

| File | Role |
| --- | --- |
| `EmployerApp.jsx` | Default export. Top-level shell: header, hero stats, data-source switcher, tabs (`Blind shortlist`, `Reviewer queue`, `Audit log`), all state and action handlers. |
| `EmployerApp.css` | All styling (`emp-*` classes), DM Sans + Manrope, responsive down to mobile. Edit here for visual changes. |
| `ShortlistBoard.jsx` | Disclaimer, lock bar + confirm step, candidate cards, rubric breakdown, reveal / reveal-all, flagged hand-off to review queue. |
| `ResumeCompare.jsx` | Locked-state panel plus post-lock split-screen comparison and rank-movement chips. |
| `ReviewerQueue.jsx` | Queue list, detailed flagged case, viva Q/A, replay section, decision form (mandatory reason ≥ 8 chars, max 500). |
| `ReplaySlider.jsx` | Checkpoint range slider, snapshot header, line-level diff against previous checkpoint, step timeline chips. Keyed by token in `ReviewerQueue`. |
| `AuditLog.jsx` | Actor filter chips with counts, search box, refresh button, newest-first table. |
| `employerUtils.js` | Pure helpers and validators: status/decision labels, reason validation, line diff, replay snapshot/stats, rank movement, API normalizers, audit sorting/formatting. No React, no I/O. |
| `mockData.js` | Synthetic demo dataset only: 4 candidates, 6 replay checkpoints, review queue item, audit seed, synthetic résumé baseline. No real PII. |
| `employerApi.js` | Data adapters. Exports `SOURCE_MODES`, `getInitialSourceMode`, `resolveApiBaseUrl`, `createMockEmployerApi`, `createHttpEmployerApi`, `createEmployerApi`. |
| `employerUtils.test.js` | `node:test` tests for utilities. |
| `employerApi.test.js` | `node:test` tests for mock + fake-fetch demo/live HTTP adapters. |

## 3. How to mount / integrate

```jsx
import EmployerApp from "./pages/employer/EmployerApp.jsx";

export default function App() {
  return <EmployerApp />;
}
```

Optional props for tests/embedding:

- `initialMode`: `"mock" | "demo" | "live"` (falls back to env/default).
- `apiBaseUrl`: overrides `VITE_API_BASE_URL` (useful for tests).

Environment variables:

- `VITE_EMPLOYER_DATA_MODE` — `mock` (default), `demo`, or `live`. Unknown values fall back to `mock`.
- `VITE_API_BASE_URL` — defaults to `/api`; trailing slashes are stripped.

`EmployerApp` default-exports only. All other screen components are default exports too. The folder's JSX files expect a React 19 + Vite host.

## 4. Data modes and adapters

Every adapter implements the same shape:

```js
{
  mode,                       // "mock" | "demo" | "live"
  capabilities: { seed, reveal, audit, replay },
  getShortlist(),             // -> { disclaimer, locked, resumeBaseline, candidates[] }
  lockShortlist(),            // -> { locked }
  revealIdentity(anonToken),  // -> { anonToken, name, college, email, gpa, revealed }
  getReviewerQueue(),         // -> { items[], note }
  submitReviewerDecision(anonToken, decision, reason),
  getAuditLog(),              // -> { entries[], note }
  // demo/mock only:
  seed?(),                    // POST /demo/seed
}
```

### `mock` (default)

- In-memory per `createMockEmployerApi()` instance; `Reset mock data` creates a fresh instance and clears revealed identities.
- Blind ranks are **derived**, not hardcoded: sort by rubric total (falling back to `score`) then `vivaConfidence`, then token. Rubric totals in `mockData.js` are maintained to sum to the declared score (covered by a unit test).
- Before lock: `resumeRank`, `profile`, and identity fields are stripped from candidates; `revealIdentity` throws.
- After lock: résumé ranks/profiles appear; reveal returns the synthetic identity and appends `IDENTITY_REVEALED`.
- Reviewer decision validates reason, updates the candidate status (`APPROVE → CLEAN`, `REVERIFY → REVERIFY`, `REJECT → REJECTED`), removes the item from the queue, and appends an audit entry. Already-decided tokens are rejected.
- Default mock state: 4 candidates, 1 flagged (`CAND-C87D`), audit seed includes lock/reveal-free pre-history.

### `demo` (`/demo/*` endpoints on the FastAPI backend)

- `GET /demo/shortlist`, `POST /demo/lock`, `POST /demo/reveal/{token}`, `GET /demo/reviewer`, `POST /demo/reviewer/{token}/decision?decision=...&reason=...`, `POST /demo/seed`.
- Identical to the backend demo contract in `backend/app/demo_routes.py` (branch `backend/Shreyas`).

### `live` (`/employer/*` + `/reviewer/*`)

- `GET /employer/shortlist`, `POST /employer/lock`, `POST /employer/reveal` (JSON `{ anon_token }`), `GET /reviewer/queue`, `POST /reviewer/decision` (JSON `{ anon_token, decision, reason }`).
- `seed` throws: demo-only.

### HTTP error handling

- Network failure → `Could not reach the API at <base>. Check VITE_API_BASE_URL and that the backend is running.`
- Non-2xx → `detail` from JSON if present, else `HTTP <status>`.
- Non-JSON body → `detail` is the first 200 chars of text.
- `fetchImpl` is injectable for tests.

## 5. Backend gaps the adapter bridges (read before touching API code)

These gaps were discovered against `backend/Shreyas`. They are deliberate, commented compensations — do not "simplify" them away unless the backend changes.

1. **No audit-log endpoint.**
   - HTTP modes keep a local in-memory audit writer for this browser session. Demo mode starts with `MOCK_AUDIT_SEED`; live mode starts empty. All such entries carry `source: "local-session"`; demo seed entries carry `source: "seed"` (or their seed source).
   - `getAuditLog()` returns a `note` shown in the UI stating this clearly.
   - Actions logged: lock (`LOCK_BLIND_SHORTLIST` demo / `SHORTLIST_LOCKED` live), reveal (`IDENTITY_REVEALED`), reviewer decision (`DECISION` with decision + reason).

2. **Queue endpoints return no checkpoints.**
   - For the known synthetic demo tokens (`CAND-*` in `MOCK_REVIEW_QUEUE`), `enrichSyntheticReplay` attaches `DEMO_REPLAY_CHECKPOINTS` and sets `checkpointSource: "demo-fixture"`. A queue-level `note` explains this.
   - Unknown/live tokens with no checkpoints get `checkpointSource: "none"` and an honest empty replay state ("no checkpoints returned").

3. **Résumé ranks are not exposed by the API.**
   - If every candidate has an API `resume_rank` → `resumeBaseline: "api"`.
   - Else for known demo tokens, `SYNTHETIC_RESUME_BASELINE` supplies the rank and `resumeBaseline: "synthetic-fallback"` (UI shows a note).
   - Else `resumeRank` stays `null` → UI shows "Baseline unavailable"/"No résumé baseline ranks".
   - `resumeBaseline` values: `none` (before lock or unavailable), `mock`, `api`, `synthetic-fallback`.

4. **Live `/employer/shortlist` always reports `locked: false` (backend statelessness).**
   - `lockedLocally` remembers a successful lock for the adapter lifetime; `knownLocked` gates reveal.
   - `revealIdentity` refuses locally before any reveal call if not locked (`Lock the blind shortlist before revealing identities.`), even though the backend would also reject.
   - Note: `getShortlist()` sets `knownLocked = result.locked`, so calling it before lock is what establishes the initial false state; `lockShortlist()` sets both flags true.

5. **Live `/employer/shortlist` has no `status` field and exposes only viva-clean candidates.**
   - `normalizeShortlistResponse` defaults missing status to `"CLEAN"`. Do **not** derive status from `paste_flag` here — it caused false flags.

6. **Live reviewer queue uses `state: "VIVA_FLAGGED"` and can keep returning decided candidates.**
   - `normalizeQueueResponse` maps `VIVA_FLAGGED → HITL_FLAG` (and `statusMeta` maps either to label `HITL FLAG`, tone `flag`).
   - `getReviewerQueue` in the HTTP adapter filters normalized items to `status === "HITL_FLAG"` so decided rows disappear from the queue even if the backend still returns them.

7. **CORS / `/api` proxy is a host-app concern.**
   - Backend has no CORS middleware and no `/api` prefix. The browser likely needs a Vite proxy (or `VITE_API_BASE_URL` pointing at the backend origin with CORS enabled). That config is outside this folder; the UI surfaces friendly fetch errors.

## 6. Normalized data shapes

### Shortlist candidate

```js
{
  anonToken: "CAND-A19F",
  blindRank: 1,          // number or null; adapter/mock fills missing ranks from score
  score: 92,             // number (0-100)
  status: "CLEAN",       // "CLEAN" | "HITL_FLAG" | "REVERIFY" | "REJECTED" | others
  pasteFlag: false,
  resumeRank: null,      // null until locked; number afterwards if known
  rubric: [{ key, label, score, max }] | null,
  vivaConfidence: 90 | null,
  profile: "..." | null, // only after lock if available
  resumeSummary: "..." | null, // only after lock (demo/mock)
}
```

Identities are **not** stored on candidates. `EmployerApp` keeps `identities[anonToken]` only after a successful reveal; `ShortlistBoard` and `ResumeCompare` read from that map.

### Queue item

```js
{
  anonToken: "CAND-C87D",
  score: 48,
  status: "HITL_FLAG",
  pasteFlag: true,
  viva: { question, answer, verdict },   // verdict "FLAGGED" etc.
  checkpoints: [{ seq, label, content, pastedChars, at, hash }],
  checkpointSource: "api" | "demo-fixture" | "none",
  flagReasons: ["..."],
  reviewDecision: null | string,
}
```

### Audit entry

```js
{ id, at, actor, action, anonToken, reason, decision, source }
```

`source`: `"backend"` (normalizer default), `"seed"`, `"mock"`, `"local-session"`. AuditLog shows a small `session` tag for `local-session`.

### Checkpoint replay

`replaySnapshot(checkpoints, index)` returns `{ count, index, checkpoint, previous, addedLines, removedLines, deltaChars, isPasteStep, ... }`. `isPasteStep` is true when `checkpoint.pastedChars > 0` or the pasted count increased; `PASTE_FLAG_THRESHOLD = 200`. `ReplaySlider` opens at the flagged checkpoint when present, otherwise the last checkpoint. `diffLines(before, after)` is a small line diff.

## 7. Invariants and UX rules

- **No names/college/email before lock.** Even when `shortlist.locked` is true, identity details appear only after an explicit reveal for that token.
- **Lock is a deliberate two-step action** (Lock button → inline confirm/cancel). Locking enables reveal and unlocks résumé comparison.
- **Résumé comparison is gated on `shortlist.locked`.** Never show résumé rank next to an anonymous token before lock — it could leak college tier.
- **Relaxed timing / stale-safe refresh:** after reveal or decision, failed refreshes are swallowed so already-shown results stay on screen.
- **Reveal all** sequentially reveals eligible (non-`REJECTED`, not-yet-revealed) candidates and stops on first error with a warning toast.
- **Reviewer decisions:** mandatory reason trimmed, ≥ 8 characters (`MIN_REASON_LENGTH`), max 500 in the textarea; options `APPROVE`, `REVERIFY`, `REJECT`. UI says no auto-bans.
- **Honest notes:** synthetic-data disclaimer (`"Simulated Shortlist (Synthetic Data)"`), source-mode label visible in header and selector, notes on API gaps, audit footer caveat that records are not yet immutable/production-hardened.
- **Accessibility:** semantic buttons/roles (`tablist`/`tabpanel`, `role="status"`, `role="alert"`), focus-visible outlines, sr-only labels, reduced-motion CSS.
- **Mock data must stay fictional.** No real candidate details. Keep `demo` names aligned with backend: `CAND-A19F` Aarav More (Unranked Tier-3 College), `CAND-B42C` Bhavya Shah (Elite Campus Institute), `CAND-C87D` Chirag Patil (Demo City College), `CAND-D04E` Diya Rao (Demo District College).
- **Synthetic scenario ranks:** blind A19F #1 (92%), D04E #2 (81%), B42C #3 (54%), C87D #4 (48%, flagged); résumé baseline A19F #3, B42C #1, C87D #2, D04E #4. Blind ranks are computed from rubric/viva values, not hardcoded.

## 8. State & data flow in `EmployerApp`

- Holds `sourceMode`, `api` (created via `createEmployerApi`; replaced on mode change/reset), `tab`, `hub` (`{ loading, error, shortlist, queue, audit }`), `identities`, `busyAction`, `actionError`, `toast`.
- Initial load and every refresh call `getShortlist`, `getReviewerQueue`, `getAuditLog` in parallel.
- `useEffect` loading is keyed on `api`; in-flight loads are ignored on cleanup. React StrictMode double-invoke is handled.
- Handlers: `handleLock`, `handleReveal`, `handleRevealAll`, `handleDecision`, `handleSeed` (demo only), `handleResetMock` (mock only), `handleModeChange`, `refresh`.
- Busy-state strings: `lock`, `refresh`, `seed`, `reveal-all`, `reveal:<token>`, `decision:<token>`.
- Do not move adapter creation into `useMemo` on a changing nonce — the current `useState`-held instance is intentional and lint-clean.

## 9. Testing / verification

From a host frontend with Vite + React installed, tests can run directly with Node (no bundler needed):

```bash
node --test frontend/src/pages/employer/employerUtils.test.js frontend/src/pages/employer/employerApi.test.js
```

Current coverage: 22 tests, including mock flow, lock/reveal gating, demo HTTP adapter, live HTTP adapter, error paths, replay diff/snapshot/stats, validators, normalizers, rubric-total consistency.

Lint/build verification used a temporary harness (not committed): `origin/bhagyashree-candidate`'s `frontend/` scaffold with `src/App.jsx` mounting `<EmployerApp />`, then `npm run build` and `npx eslint src/pages/employer` (0 errors, 0 warnings). If you change imports or hooks, re-run both in a scaffold; `main` itself has no frontend tooling yet.

Important lint constraint: the host scaffold uses ESLint 10 + `eslint-plugin-react-hooks` v7 recommended rules, which flag synchronous `setState` inside effects and state-sync effects. Keep state updates in async callbacks/event handlers; key stateful children by token when switching candidates (as `ReviewerQueue` does with `ReplaySlider` and `DecisionForm`) instead of syncing props to state in an effect.

## 10. Safe extension guidelines for AI assistants

- Keep this folder **self-contained**; do not import from other pages/scaffolds that are not on `main` unless the integration task explicitly says so.
- Match existing style: double-quoted strings, default-exported components, `emp-*` CSS classes, pure helpers in `employerUtils.js`.
- When the backend gains endpoints (audit log, checkpoints, résumé ranks, accurate lock state), update the adapter and remove only the corresponding fallback; update tests and the gap notes in UI.
- Never commit real candidate PII, secrets, or `.env` values. This folder intentionally contains only synthetic data.
- Keep tests passing and run lint/build in a scaffold after any JSX/hook change.
- Git hygiene for this task: only `frontend/src/pages/employer/**` belongs to this work; keep it on `project/employer-reviewer-hub`, never touch `main` or other developers' branches.
