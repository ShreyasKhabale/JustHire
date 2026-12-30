# JustHire

> **Proof Over Pedigree — Just Hire on Skill.**

JustHire (formerly **KaushalProof**) is a proposed mobile-first, blind, skills-based hiring platform for India's overlooked graduates. It is designed around practical job tasks, privacy-preserving candidate identities, verifiable work-process evidence, short vernacular micro-vivas and human review.

The central idea: **employers should shortlist candidates on demonstrated skill and evidence of their work, not on college pedigree.**

---

## Project at a glance

| Item | Details |
| --- | --- |
| Project | **JustHire** (formerly KaushalProof) |
| Tagline | **Proof Over Pedigree — Just Hire on Skill** |
| Team | **Gearshift Guardians** — 4 members |
| Institution | MIT Academy of Engineering, Pune |
| Event | GDG DIT x INCURSION 2027 |
| Track | Track 3: **Final Hour** |
| Problem statement code | **FH-4** |
| Sponsor | The Painsparc Company |
| Bonus integration | **RP-4 — Rings Proof-of-Work** |
| Demo data policy | **100% synthetic data; zero real PII** |
| Repository | [ShreyasKhabale/JustHire](https://github.com/ShreyasKhabale/JustHire) |

> **Scope and implementation note:** This README is the project master specification and proposed architecture. A feature described here is not automatically a completed or production-ready feature. Implementation, integration, testing and deployment status must be demonstrated separately. All named candidates and hiring outcomes in the demo are fictional synthetic records.


# 👥 Team Ownership & Contribution Guide

All four members work in the same monorepo. This section is the shared ownership map for development.

| Member | Primary ownership | Main deliverables | Main folders |
| --- | --- | --- | --- |
| **Member 1 — Candidate Mobile PWA** | Candidate experience | Mobile task runner, IndexedDB offline autosave, pause-safe timer, EN/HI/MR toggle, audio prompts, telemetry UI and micro-viva UI | `frontend/src/pages/candidate/` |
| **Member 2 — Employer & Audit Hub** | Employer/reviewer experience | Blind shortlist, resume-vs-blind comparator, PII reveal UI, HITL reviewer console, bias charts and Task Studio | `frontend/src/pages/employer/` |
| **Member 3 — Backend, Security & PoW** | Core services and trust layer | FastAPI APIs, encrypted PII vault, anonymous sessions, scoring, audit logs, Rings PoW JSON-LD export/verification | `backend/app/` |
| **Member 4 — AI Anti-Cheat, Indic & Demo Lead** | Verification and demonstration | Paste-burst analysis, viva engine, Bhashini/Whisper integration, synthetic seed data and demo flow/video | `backend/app/ai_anti_cheat/`, `data/` |

### Shared rules

1. Use **synthetic data only** for the competition demo; never commit real PII or secrets.
2. Coordinate API/schema changes before changing shared contracts.
3. Add or update tests when changing shared behaviour.
4. Keep README checklist items unchecked until they are actually tested.
5. Label simulated data and outcomes clearly in the UI.
6. Open a PR for substantial work and describe what was changed and tested.

### Suggested branch naming

```text
frontend/member1-<feature>
frontend/member2-<feature>
backend/Shreyas-<feature>
member4/<feature>
```

Do not commit substantial feature work directly to `main`.

### Backend quick test

```bash
cd backend
pip install -r requirements.txt
pytest -q
```

### Team handoffs

- **Member 1 → Member 3:** Candidate API contract, submission payloads and sync behaviour.
- **Member 2 → Member 3:** Shortlist, lock, reveal, reviewer and PoW API requirements.
- **Member 3 → Members 1/2:** Backend endpoints, response schemas and reveal constraints.
- **Member 4 → Member 3:** Anti-cheat signals, viva outputs and review-state requirements.
- **All members → Member 4:** Demo readiness, synthetic data changes and final presentation evidence.

---

## 1. Problem statement and evidence

India's graduate hiring process can fail capable candidates in several ways: institutional pedigree can influence screening, online assessments can exclude people with limited devices or connectivity, language barriers can reduce access, and employers may struggle to distinguish a candidate's own work from work produced or heavily assisted by others. Candidates may also have to repeat similar unpaid assessments for each employer, without a reusable record of demonstrated ability.

### The problem areas

1. **Graduate unemployment and qualification mismatch:** Graduate unemployment remains materially higher than the overall unemployment rate, while many graduates work in roles that do not match their qualifications.
2. **The employability paradox:** A national employability estimate does not mean every candidate can access suitable work or that every employer can reliably identify the right skills.
3. **Institutional signalling:** College reputation and resume signals can influence recruitment, while a candidate's actual ability may not be visible from a resume alone.
4. **Access and language exclusion:** Heavy desktop-first portals, unreliable networks, budget Android devices and English-only experiences can create avoidable barriers.
5. **Assessment trust:** Resumes and take-home assignments can be difficult to authenticate. Automated AI-text detection alone is not a reliable basis for rejecting a candidate.
6. **No portable proof:** Candidates often have no employer-independent, verifiable record of their completed tasks, assessment evidence and demonstrated skills.

### Research and evidence

The following sources motivate the problem. Their measures are different and should not be treated as interchangeable:

- **Graduate unemployment and job alignment — NITI Aayog (2026):** NITI Aayog's *Reimagining Skilling for Viksit Bharat* discusses graduate unemployment of 13% overall and 20.4% among graduate women, and reports that only 8.25% of graduates are employed in roles aligned with their qualifications. The 8.25% figure is cited from the Economic Survey 2024–25; the unemployment figures are attributed to PLFS 2023–24. These are source-period figures, not a live 2026 unemployment estimate. NITI Aayog's report also notes that it compiles data from multiple sources and does not itself confirm the authenticity of all underlying data or the accuracy of their methodologies.
- **Employability — India Skills Report 2026:** The report gives an employability estimate of **56.35%**, defined in the report as the share of candidates scoring above 60% on its Graduate Employability Test (GET). It is an assessment-based employability measure, not the employment rate or the percentage of graduates who currently have jobs.
- **College signalling — Batheja, Hirshleifer and Kaur (2025):** Their correspondence experiment sent 16,944 resumes to 1,412 job postings for recent engineering graduates at small and medium firms. In that study, the callback effect of a mid-tier college compared with an unranked college was close to zero. This supports examining how education signals affect recruitment; it does not establish that college identity never matters in every hiring context.
- **Corporate recruitment hierarchies — Sadik and Brown (2019):** Their qualitative study of recruitment practices at 13 leading corporations in high-growth sectors in India examines how corporate recruitment practices shape graduate employability hierarchies.

**Source links**

1. [NITI Aayog — India’s higher and technical education system](https://www.niti.gov.in/node/2397)
2. [The Indian Express — NITI Aayog graduate unemployment and qualification mismatch coverage (26 August 2026)](https://indianexpress.com/article/india/generic-degrees-like-ba-b-sc-b-com-have-weak-job-linkages-need-reforms-niti-aayog-10849579/)
3. [India Skills Report 2026 — report PDF](https://wheebox.com/assets/pdf/ISR_Report_2026.pdf)
4. [Batheja, Hirshleifer and Kaur — Does signaling college-level human capital matter? An experimental study in India (2025)](https://repositories.cdlib.org/uc/item/67d0d1kv)
5. [Sadik and Brown — Corporate recruitment practices and the hierarchy of graduate employability in India (2019)](https://orca.cardiff.ac.uk/id/eprint/129590/)

---

## 2. Proposed solution — a three-part fusion

JustHire combines three connected capabilities:

### A. FH-4 core: blind, real-task hiring

- Creates job-derived micro-tasks from real job descriptions rather than relying only on abstract multiple-choice questions.
- Uses an anonymous candidate token during blind assessment.
- Keeps identity fields separate from assessment records.
- Evaluates submitted work against objective tests and structured rubrics.
- Shows evidence and rubric breakdowns alongside the candidate's work.
- Keeps identity hidden until an employer finalizes and locks the blind shortlist.

### B. RP-4 bonus: Rings Proof-of-Work ledger

- Records staged work checkpoints, test-pass history and iterative edit differences.
- Builds SHA-256 hashes over the relevant evidence.
- Exports a Rings-compatible JSON-LD proof-of-work manifest.
- Provides a verification view and a shareable candidate skill card.
- Aims to let candidates reuse verifiable evidence across participating employers rather than repeatedly starting from zero.

### C. Edge and audit: offline Indic PWA plus 90-second micro-viva

- Provides a lightweight, mobile-first Progressive Web App designed for low-bandwidth conditions.
- Saves task drafts locally and synchronizes them when connectivity returns.
- Supports English, Hindi and Marathi UI and assessment prompts.
- Uses a short, adaptive micro-viva to ask about the candidate's own submitted work.
- Routes suspicious or uncertain cases to a human reviewer. **No candidate should be automatically banned solely on an AI-text score.**

---

## 3. Complete feature specification — six pillars

### Pillar 1 — Blind Real-Task Hiring Engine (FH-4 core)

**Job-derived micro-tasks**

Tasks are derived from realistic job requirements. Example task categories include messy CSV cleanup, a frontend bug fix, structured client issue resolution, data/Excel operations, sales, support and design workflows.

**Blind gateway and split PII vault**

- Generate a pseudonymous token such as `CAND-A19F`.
- Keep candidate identity fields in a separate vault from task submissions and scoring records.
- Encrypt identity fields using the proposed AES-256-GCM design.
- Pass the anonymous token to assessment, scoring and employer-ranking components rather than exposing name, college or GPA.
- Keep the mapping between token and identity restricted to the authorized reveal workflow.

**Deterministic sandbox and rubric scorer**

- Run supported tasks in an isolated assessment environment.
- Apply unit tests, hidden edge cases and structured rubric checks.
- Store test outcomes and rubric breakdowns with the submission evidence.
- Treat sandbox isolation, resource limits and network restrictions as required security controls to validate, not as assumptions.

**Evidence-first candidate cards**

Show the anonymized candidate token, task result, rubric breakdown, work sample, relevant checkpoints and verification state. The employer should be able to understand why a candidate received a score.

**Post-shortlist identity reveal**

Identity remains hidden until the employer selects **Finalize & Lock Blind Shortlist**. The reveal action should be authorized, logged and associated with the shortlist lock. The audit record should capture the actor, action, candidate token and reason or context.

### Pillar 2 — Four-gate anti-cheat and human audit pipeline

| Gate | Name | Proposed behaviour |
| --- | --- | --- |
| 1 | Task-specific validation | Check functional correctness using hidden edge cases, unit tests and rubric constraints. |
| 2 | Work-process telemetry | Capture incremental diffs at 30-second intervals, checkpoint SHA-256 hashes, edit cadence and possible paste-burst anomalies. |
| 3 | 90-second adaptive micro-viva | Generate 2–3 targeted questions tied to the candidate's own submitted work or diff. Accept short text or voice responses in English, Hindi or Marathi. |
| 4 | Human-in-the-loop review | Route flagged or uncertain submissions to a reviewer. Provide evidence and Approve, Re-Verify or Reject actions with mandatory recorded reasons. |

**Gate 1 — Task-specific validation**

Task correctness is assessed against the task's expected output, hidden edge cases and structured rubric. A correct result is evidence of task performance, not by itself proof of how the work was produced.

**Gate 2 — Work-process telemetry**

Capture checkpoint diffs, hashes, edit cadence and paste-burst signals. Telemetry is a risk signal for review, not conclusive proof of cheating. Candidates should be informed about the telemetry collected and how it is used.

**Gate 3 — Adaptive micro-viva**

Generate two or three focused questions from the candidate's own submission or changes. The short verification is designed to check whether the candidate can explain key decisions and demonstrate ownership of the work. Support text and voice responses in English, Hindi and Marathi.

**Gate 4 — Human Reviewer Console**

The reviewer sees relevant evidence, including the diff history, paste-spike timeline and viva response. Available decisions:

- **Approve** — allow the submission to proceed.
- **Re-Verify** — request another verification step.
- **Reject** — reject with a mandatory documented reason.

AI-generated scores or AI-text detector outputs must not independently trigger an automatic ban. The reviewer decision and reason should be recorded.

**Audit and rules engine**

Provide an append-oriented audit history for sensitive actions, reviewer decisions, reveal operations and configurable audit rules. Strong immutability requires appropriate storage, access control and tamper-evidence at deployment; it should not be claimed solely because an application writes log records.

### Pillar 3 — Bharat-first mobile, offline and Indic layer

**Low-bandwidth mobile PWA**

- Target a lightweight experience of **less than 150 KB per view**.
- Prioritize budget Android devices and constrained network conditions.
- Avoid heavy video-proctoring requirements.
- Keep task interfaces usable on narrow screens.

**Offline-resilient draft sync**

- Use IndexedDB for local draft persistence.
- Use Service Workers for application caching and offline access.
- Preserve work during network interruption.
- Synchronize compressed JSON deltas when connectivity returns, targeting **less than 50 KB per sync payload**.
- Handle retries and duplicate sync attempts safely.

**Pause-safe timers**

Pause or safely reconcile assessment timers during connectivity loss. Clearly communicate the timer state and preserve candidate work rather than silently losing progress.

**Multilingual UI and voice**

- Day-one target: English, Hindi and Marathi.
- Integrate Digital India Bhashini for supported language and voice workflows.
- Use browser Web Speech capabilities as a live-demo fallback where supported.
- Plan for expansion to 8 or more Indian languages.
- Treat browser speech support, network access and API availability as runtime dependencies; provide a usable text path when voice is unavailable.

### Pillar 4 — Employer calibration, baseline and bias hub

**Blind shortlist board**

Display anonymous candidate tokens ranked using task skill evidence and relevant viva confidence. Keep the underlying evidence accessible to authorized employers.

**Blind versus resume baseline comparator**

Provide a split-screen comparison of:

- A simulated traditional resume/college/keyword-based ranking.
- JustHire's simulated blind, skill-based ranking.

The comparison must be visibly labeled:

> **Simulated Shortlist (Synthetic Data)**

It is a controlled demonstration of how ranking can differ under two illustrative approaches. It is not a real hiring study or proof of measured production impact.

**Bias audit dashboard**

For the synthetic demo, compare assessment outcomes across:

- Submission language: English versus Hindi/Marathi.
- Device or bandwidth tier.
- College tier.

The dashboard is intended to expose potential disparities for investigation. Synthetic demo charts cannot establish real-world fairness. Any real deployment would need an appropriate, lawful data policy, sufficient sample sizes, privacy safeguards and a documented fairness methodology.

### Pillar 5 — Portable Rings Proof-of-Work ledger (RP-4 bonus)

**Tamper-evident proof-of-work manifest**

The proposed manifest includes:

- Candidate anonymous token.
- Task and submission references.
- Staged checkpoint hashes.
- Relevant test and sandbox score evidence.
- Viva verification status.
- Hash-chain or manifest integrity information.

Use SHA-256 to hash the agreed evidence and export a Rings-compatible JSON-LD representation.

**Hash verification viewer**

Allow a verifier to recompute and compare hashes, inspect the manifest structure and identify a mismatch. A matching hash supports integrity of the hashed data; it does not independently prove a candidate's identity, skill or truthfulness of every recorded event.

**Shareable skill card**

Create a portable candidate card that presents verified task evidence and the associated proof manifest without exposing unnecessary personal information.

> The exact Rings integration contract, credential semantics and interoperability requirements must be validated against the official RP-4 specification before claiming compatibility.

### Pillar 6 — Generic platform and multi-tenant modules

**Role-agnostic Task Studio**

A no-code task and rubric builder intended to support:

- Technology and software tasks.
- Data and Excel operations.
- Sales.
- Customer support.
- Design.

**ATS integrations and export**

Plan REST webhooks and export workflows for systems such as Zoho, Darwinbox and Greenhouse, along with a one-click CSV export. WhatsApp integration is also a proposed integration target and depends on the relevant provider API, approvals and deployment configuration.

**White-label campus mode**

A multi-tenant portal concept for Tier-2 and Tier-3 college Training and Placement cells, SMB employers and skilling missions. Tenant-level data separation and access controls are required.

---

## 4. System architecture, technology stack and data flow

### Five-layer architecture

| Layer | Components | Responsibility |
| --- | --- | --- |
| 1. Bharat Edge Client | React, Vite, PWA, IndexedDB, Service Workers, Bhashini integration | Candidate experience, offline draft storage, language and voice UI. |
| 2. Blind Gateway API | FastAPI, Python, AES-256-GCM PII vault | Anonymous candidate tokens, identity separation and controlled reveal. |
| 3. Scoring and Anti-Cheat | Docker/isolated rubric sandbox, telemetry scorer, LLM diff-probe viva engine, Whisper-Tiny/Bhashini | Task validation, work evidence, viva generation and verification. |
| 4. Trust and Audit | PostgreSQL/SQLite split schema, SHA-256, Rings JSON-LD | Submission records, audit history, proof manifests and verification. |
| 5. Employer and ATS Hub | React dashboard, bias parity engine, REST webhooks | Blind shortlist, baseline comparison, reviewer console and employer integrations. |

### High-level data flow

1. Candidate opens the PWA and receives or creates an anonymous candidate session.
2. Candidate completes a job-derived task. Drafts and checkpoints are saved locally and synchronized when connectivity permits.
3. The blind gateway stores identity data separately from anonymous assessment data.
4. The sandbox evaluates task output and the telemetry pipeline processes relevant checkpoint evidence.
5. The viva engine generates targeted questions from the submitted work; the candidate responds.
6. The system marks the submission for progression or human review according to configured rules.
7. Employers view anonymized evidence and compare the illustrative resume baseline with the blind shortlist.
8. After the employer locks the shortlist, an authorized reveal action accesses the identity vault and records an audit event.
9. The proof-of-work service exports a Rings-compatible JSON-LD manifest for verification.

### Proposed database tables

| Table | Proposed fields | Purpose |
| --- | --- | --- |
| `pii_vault` | `vault_id`, `anon_token`, `enc_name`, `enc_college`, `enc_gpa`, `enc_resume` | Separate encrypted identity information. |
| `blind_submissions` | `submission_id`, `anon_token`, `task_id`, `lang_code`, `score`, `status` | Anonymous task submission and outcome. |
| `telemetry_checkpoints` | `ckpt_id`, `submission_id`, `diff_patch`, `sha256_hash`, `paste_flag` | Work-process checkpoints and telemetry signals. |
| `viva_sessions` | `viva_id`, `submission_id`, `prompt_q1`, `prompt_q2`, `reply`, `viva_score` | Viva prompts and candidate responses. |
| `audit_logs` | `log_id`, `actor_role`, `action_type`, `anon_token`, `reason`, `created_at` | Sensitive action and reviewer-decision history. |

These are logical table specifications. Production deployment must add appropriate primary and foreign keys, indexes, tenant scoping, retention rules, access policies, encryption-key management and migration strategy.

### Core REST API contract

| Method | Endpoint | Intended behaviour |
| --- | --- | --- |
| `POST` | `/api/candidate/submit` | Submit task artifact and checkpoints; return the next viva questions when applicable. |
| `POST` | `/api/candidate/viva` | Accept viva response and compute a CLEAN or FLAGGED state under configured rules. |
| `GET` | `/api/employer/shortlist` | Fetch blind candidate list and resume-baseline ranks. |
| `POST` | `/api/employer/reveal` | Lock the shortlist, perform authorized PII reveal and write an audit event. |
| `GET` | `/api/reviewer/queue` | Fetch flagged submissions and supporting evidence for human review. |
| `POST` | `/api/reviewer/decision` | Store Approve, Re-Verify or Reject decision with a mandatory reason. |
| `GET` | `/api/pow/{anon_token}` | Export the candidate's verifiable Rings proof-of-work JSON-LD manifest. |

Authentication, authorization, request/response schemas, validation errors, rate limits and versioning must be defined before these endpoint contracts are considered implementation-complete. In particular, shortlist locking and identity reveal must be restricted to authorized employer roles.

---

## 5. Round 2 synthetic demo scenario

The demo must prominently display:

> # Simulated Shortlist (Synthetic Data)
>
> All candidate profiles, scores, ranks, activity histories and outcomes shown below are fictional. No real candidate information is used.

The scenario illustrates how a skill-first ranking can differ from a simulated resume-led ranking. It is not a claim about actual hiring outcomes.

| Synthetic candidate | Illustrative profile | Resume rank | JustHire blind result |
| --- | --- | ---: | --- |
| **CAND-A19F** | Unranked Tier-3 graduate; steady diffs; strong viva | #3 | **#1 — 92%**; CLEAN + Rings PoW |
| **CAND-B42C** | Elite-campus graduate; strong resume keywords; weak task logic | #1 | **#3 — 54%**; CLEAN |
| **CAND-C87D** | Paste-burst signal; no prior edits; fails the 90-second viva probe | #2 | **HITL FLAG**; sent to the human audit queue |
| **CAND-D04E** | Tier-2 graduate; offline work recovered and synchronized after a 2G drop | #4 | **#2 — 81%**; CLEAN |

### What the demo should prove

1. **Blind ranking can change the shortlist:** CAND-A19F moves from simulated resume rank #3 to blind rank #1 based on task evidence.
2. **Keywords are not task performance:** CAND-B42C's simulated resume rank does not guarantee a high practical-task score.
3. **Suspicion is routed to a person:** CAND-C87D is flagged for human review, not automatically banned.
4. **Connectivity loss need not erase work:** CAND-D04E demonstrates the intended offline recovery and later synchronization flow.
5. **Proof can be portable:** CAND-A19F's demo card includes the synthetic Rings PoW evidence.

All four records must be seeded from synthetic data. The baseline rankings, scores and candidate histories are controlled demo values, not observations from real applicants.

---

## 6. Four-member team distribution

| Member | Ownership | Main deliverables |
| --- | --- | --- |
| **Member 1 — Candidate Mobile PWA** | Candidate experience | Mobile task runner, IndexedDB offline autosave, pause-safe timer, English/Hindi/Marathi toggle, audio prompts, telemetry capture UI and 90-second micro-viva UI. |
| **Member 2 — Employer and Audit Hub** | Employer/reviewer experience | Blind shortlist board, resume-vs-blind comparator, post-lock PII reveal UI, HITL reviewer console, bias audit charts and Task Studio UI. |
| **Member 3 — Backend, Security and PoW** | Core services and trust layer | FastAPI server, split AES-256 PII vault, deterministic sandbox/rubric scorer, Rings SHA-256 JSON-LD exporter, audit logs, CSV export and ATS webhooks. |
| **Member 4 — AI Anti-Cheat, Indic and Demo Lead** | Verification and demonstration | Gate 2 paste-burst scorer, Gate 3 LLM diff-probe viva engine, Bhashini/Whisper integration, synthetic seed dataset, README and 3–5 minute demo video. |

### Suggested monorepo layout

```text
justhire/
├── frontend/
│   └── src/
│       └── pages/
│           ├── candidate/       # Member 1
│           └── employer/        # Member 2
├── backend/
│   └── app/
│       ├── routers/             # Member 3
│       ├── security/            # Member 3
│       ├── sandbox/             # Member 3
│       └── ai_anti_cheat/       # Member 4
├── data/
│   └── seed_synthetic.py        # Member 4
└── README.md
```

The layout is the proposed ownership map. Add actual package, test, configuration and deployment files as the implementation is built.

---

## 7. Go-to-market, unit economics and roadmap

### Proposed business model

- **Graduates:** Free access, with the long-term goal of keeping candidate participation free.
- **Employers:** B2B SaaS and/or pay-per-verified-shortlist pricing.
- **Infrastructure target:** Less than **₹8 per assessment**.

The ₹8 infrastructure figure is a target estimate, not a measured operating cost. It must be validated through usage, hosting, storage, model/API, voice and support cost measurements.

### Tier-2 pilot plan

Proposed initial pilot:

- 100 graduates.
- 2 Tier-2 college Training and Placement cells, for example in Nashik and Kolhapur.
- 5 anchor SMB employers.
- 3 calibrated job roles.

The pilot should measure task completion, offline recovery, reviewer workload, language usability, employer usefulness and any observed parity issues. Results should be reported transparently with sample sizes and limitations.

### Four-phase roadmap

| Phase | Period | Target outcomes |
| --- | --- | --- |
| **Phase 1 — Rounds 1 and 2** | Competition prototype | Working MVP, four-candidate synthetic demo and HITL console. |
| **Phase 2 — R3 Finale** | Competition finale | Full Rings PoW sync, 90-second voice viva, bias audit and 2G/offline testing. |
| **Phase 3 — Pilot** | Months 1–3 | Tier-2 pilot with 100 graduates, 5 SMBs and 3 roles. |
| **Phase 4 — Expansion** | Months 4–12 | 8+ Bhashini languages, ATS webhooks and white-label SaaS capabilities. |

---

## 8. Round 2 submission checklist

Use this checklist to track implementation and demo readiness. Keep an item unchecked until it has been tested and the evidence is available.

### Brand and presentation

- [ ] Brand name updated to **JustHire** across UI, README and slides.
- [ ] Former name KaushalProof removed from current public-facing product branding where appropriate.
- [ ] Demo visibly states **Simulated Shortlist (Synthetic Data)**.
- [ ] Demo uses only synthetic candidate records and no real PII.
- [ ] 3–5 minute demo video recorded.

### Candidate experience and offline support

- [ ] Offline draft autosave tested using browser DevTools Offline mode.
- [ ] Reconnect sync verified after a network interruption.
- [ ] English ↔ Hindi/Marathi language toggle works.
- [ ] Candidate can complete the supported task flow on a mobile-sized viewport.
- [ ] Timer pause/recovery behaviour is verified.
- [ ] Sync payload and per-view size targets measured.

### Assessment integrity and human review

- [ ] Task-specific validation and rubric scoring tested.
- [ ] Checkpoint telemetry and paste-burst signal tested.
- [ ] Paste-burst signal can lead to a viva probe and then an HITL queue entry.
- [ ] Viva questions are grounded in the candidate's own work.
- [ ] AI-text score alone cannot auto-ban a candidate.
- [ ] Reviewer can Approve, Re-Verify or Reject with a mandatory reason.
- [ ] Reviewer actions appear in the audit history.

### Employer experience, privacy and proof

- [ ] Blind vs. resume split-screen demonstrates the synthetic Tier-3 candidate at #1 and elite-campus candidate at #3.
- [ ] Candidate identity remains hidden before shortlist lock.
- [ ] Post-shortlist PII reveal works only for an authorized employer role.
- [ ] PII reveal writes an audit entry.
- [ ] Bias audit views display synthetic-data disclaimers.
- [ ] Rings PoW JSON-LD manifest exports for the top blind candidate.
- [ ] Hash verification viewer detects a deliberately modified manifest.
- [ ] ATS/CSV export behaviour is documented or demonstrated where implemented.

---

## 9. Privacy, security and responsible assessment principles

JustHire's demo policy is **100% synthetic data and zero real PII**. Seed data must use fictional names or anonymous identifiers, fictional institutions and fabricated assessment histories. Do not import real resumes, phone numbers, email addresses, student IDs or candidate records into the competition demo.

The intended security model includes:

- Separate identity and assessment storage.
- Encryption of identity fields using AES-256-GCM, with keys managed outside source control.
- Role-based authorization for employer reveal and reviewer actions.
- Anonymous tokens in downstream assessment and ranking workflows.
- Input validation and isolation for task execution.
- Access-controlled audit history for sensitive actions.
- Candidate-facing disclosure of collected work telemetry and its purpose.
- No automatic rejection or ban based only on AI-text detection.
- Human review with recorded reasons for flagged cases.
- Appropriate retention, deletion and tenant-isolation policies before real-world deployment.

These are design requirements. Do not describe the platform as secure, tamper-proof, immutable or compliant solely because these controls appear in the architecture. Those properties require implementation, testing and operational evidence.

---

## 10. Current project status and contribution guidance

This repository README documents the intended competition solution and its target architecture. It does not assert that every listed module, API, integration or security control has been implemented.

As development progresses:

1. Keep the implementation status accurate.
2. Add installation and local-run instructions once the actual project configuration is committed.
3. Document environment variables without committing secrets.
4. Add tests and screenshots or short demo evidence for completed features.
5. Update the checklist only after verification.
6. Document limitations, fallback behaviour and any integration that is simulated rather than live.

### Repository

[**ShreyasKhabale/JustHire — GitHub**](https://github.com/ShreyasKhabale/JustHire)

**JustHire — Proof Over Pedigree. Just Hire on Skill.**
