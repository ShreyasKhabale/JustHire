import { useEffect, useMemo, useRef, useState } from "react";
import "./CandidateApp.css";
import ProofCredential from "../../components/ProofCredential.jsx";
import {
  TASK_SECONDS,
  VIVA_SECONDS,
  buildSubmissionPayload,
  buildVivaPayload,
  getInitialDraft,
  previewCsv,
  saveDraft,
  secondsFromDeadline,
} from "./assessmentUtils";

const STORAGE_KEY = "justhire-bhagyashree-draft";
const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");
const STARTER_CSV = `candidate_id,skill,score,status
C001,Communication,85,Verified
C002,Problem Solving,92,Verified
C003,Teamwork,78,Pending`;

const copy = {
  en: {
    brand: "JustHire", subtitle: "Candidate workspace", taskName: "Review candidate skills data",
    taskDesc: "Clean the CSV, verify the entries, and prepare a short explanation of your decisions.",
    time: "Time remaining", start: "Start", pause: "Pause", reset: "Reset",
    editor: "CSV editor", csvHint: "Edit the sample data below. Drafts are saved on this device.",
    checkpoints: "Checkpoints", checkpointItems: ["Inspect the CSV columns and rows", "Correct or flag inconsistent entries", "Save your draft before submitting"],
    paste: "Paste evidence", pasteHint: "Paste text you used while working. Only paste size telemetry is sent to the assessment service.",
    pastePlaceholder: "Paste working notes or copied text…",
    viva: "Quick viva", vivaHint: "Answer these short questions about your work.",
    q1: "What issue did you notice in the data?", q2: "How did you decide which entries needed attention?", q3: "What would you verify before final submission?",
    answer: "Your answer…", save: "Save draft", submitTask: "Submit task", submitViva: "Submit viva",
    saved: "Draft saved on this device", language: "हिन्दी", progress: "Progress", evidence: "Evidence captured",
    working: "In progress", submitted: "Assessment submitted", submittedHint: "Your submission was sent to the assessment service.",
    back: "Back to workspace", csvRows: "CSV rows", complete: "complete", backendError: "Submission failed. Your draft is still saved locally.",
    startViva: "Task accepted — complete the 90-second viva.", vivaTime: "Viva time",
    invalidCsv: "Fix the CSV before submitting.", checksRequired: "Complete all checkpoints before submitting.",
    answersRequired: "Answer all viva questions before submitting.", apiRequired: "A backend connection is required to submit this assessment.",
    status: "Verification status",
  },
  hi: {
    brand: "JustHire", subtitle: "उम्मीदवार कार्यक्षेत्र", taskName: "उम्मीदवारों के कौशल डेटा की जाँच करें",
    taskDesc: "CSV साफ़ करें, एंट्री सत्यापित करें और अपने निर्णयों का छोटा विवरण तैयार करें।",
    time: "बचा हुआ समय", start: "शुरू करें", pause: "रोकें", reset: "रीसेट",
    editor: "CSV एडिटर", csvHint: "नीचे दिया डेटा एडिट करें। ड्राफ्ट इस डिवाइस पर सेव होते हैं।",
    checkpoints: "चेकपॉइंट", checkpointItems: ["CSV के कॉलम और पंक्तियाँ देखें", "गलत या असंगत एंट्री सुधारें या चिन्हित करें", "सबमिट करने से पहले ड्राफ्ट सेव करें"],
    paste: "पेस्ट एविडेंस", pasteHint: "काम के दौरान इस्तेमाल टेक्स्ट यहाँ पेस्ट करें। केवल पेस्ट का आकार भेजा जाएगा।",
    pastePlaceholder: "अपने नोट्स या कॉपी किया हुआ टेक्स्ट यहाँ पेस्ट करें…",
    viva: "छोटा वाइवा", vivaHint: "अपने काम के बारे में इन छोटे सवालों के जवाब दें।",
    q1: "डेटा में आपको कौन-सी समस्या दिखी?", q2: "आपने कैसे तय किया कि किन एंट्री पर ध्यान देना है?", q3: "अंतिम सबमिशन से पहले आप क्या सत्यापित करेंगे?",
    answer: "अपना जवाब लिखें…", save: "ड्राफ्ट सेव करें", submitTask: "कार्य सबमिट करें", submitViva: "वाइवा सबमिट करें",
    saved: "ड्राफ्ट इस डिवाइस पर सेव हुआ", language: "मराठी", progress: "प्रगति", evidence: "एविडेंस कैप्चर",
    working: "जारी है", submitted: "असेसमेंट सबमिट हो गया", submittedHint: "आपका सबमिशन असेसमेंट सेवा को भेज दिया गया है।",
    back: "वापस जाएँ", csvRows: "CSV पंक्तियाँ", complete: "पूरे", backendError: "सबमिशन विफल हुआ। आपका ड्राफ्ट स्थानीय रूप से सुरक्षित है।",
    startViva: "टास्क स्वीकार हुआ — 90-सेकंड वाइवा पूरा करें।", vivaTime: "वाइवा समय",
    invalidCsv: "सबमिट करने से पहले CSV ठीक करें।", checksRequired: "सबमिट करने से पहले सभी चेकपॉइंट पूरे करें।",
    answersRequired: "सबमिट करने से पहले सभी वाइवा सवालों के जवाब दें।", apiRequired: "असेसमेंट सबमिट करने के लिए बैकएंड कनेक्शन आवश्यक है।",
    status: "सत्यापन स्थिति",
  },
  mr: {
    brand: "JustHire", subtitle: "उमेदवार कार्यक्षेत्र", taskName: "उमेदवार कौशल्य डेटाचे पुनरावलोकन करा",
    taskDesc: "CSV स्वच्छ करा, नोंदी तपासा आणि तुमचे निर्णय थोडक्यात समजावून सांगा.",
    time: "उरलेला वेळ", start: "सुरू करा", pause: "थांबवा", reset: "रीसेट",
    editor: "CSV एडिटर", csvHint: "खालील डेटा बदला. ड्राफ्ट या डिव्हाइसवर सेव्ह होतात.",
    checkpoints: "चेकपॉइंट्स", checkpointItems: ["CSV चे कॉलम आणि ओळी तपासा", "चुकीच्या किंवा विसंगत नोंदी दुरुस्त करा किंवा चिन्हांकित करा", "सबमिट करण्यापूर्वी ड्राफ्ट सेव्ह करा"],
    paste: "पेस्ट एव्हिडन्स", pasteHint: "काम करताना वापरलेला मजकूर पेस्ट करा. फक्त पेस्टचा आकार पाठवला जाईल.",
    pastePlaceholder: "तुमच्या नोंदी किंवा कॉपी केलेला मजकूर येथे पेस्ट करा…",
    viva: "झटपट वाइवा", vivaHint: "तुमच्या कामाबद्दल या छोट्या प्रश्नांची उत्तरे द्या.",
    q1: "डेटामध्ये कोणती समस्या दिसली?", q2: "कोणत्या नोंदींवर लक्ष द्यायचे हे तुम्ही कसे ठरवले?", q3: "अंतिम सबमिशनपूर्वी तुम्ही काय तपासाल?",
    answer: "तुमचे उत्तर…", save: "ड्राफ्ट सेव्ह करा", submitTask: "टास्क सबमिट करा", submitViva: "वाइवा सबमिट करा",
    saved: "ड्राफ्ट या डिव्हाइसवर सेव्ह झाला", language: "English", progress: "प्रगती", evidence: "एव्हिडन्स कॅप्चर",
    working: "प्रगतीपथावर", submitted: "असेसमेंट सबमिट झाला", submittedHint: "तुमचे सबमिशन असेसमेंट सेवेला पाठवले गेले आहे.",
    back: "परत जा", csvRows: "CSV ओळी", complete: "पूर्ण", backendError: "सबमिशन अयशस्वी. तुमचा ड्राफ्ट स्थानिकरित्या सेव्ह आहे.",
    startViva: "टास्क स्वीकारला — 90-सेकंद वाइवा पूर्ण करा.", vivaTime: "वाइवा वेळ",
    invalidCsv: "सबमिट करण्यापूर्वी CSV दुरुस्त करा.", checksRequired: "सबमिट करण्यापूर्वी सर्व चेकपॉइंट्स पूर्ण करा.",
    answersRequired: "सबमिट करण्यापूर्वी सर्व वाइवा प्रश्नांची उत्तरे द्या.", apiRequired: "असेसमेंट सबमिट करण्यासाठी बॅकएंड कनेक्शन आवश्यक आहे.",
    status: "सत्यापन स्थिती",
  },
};

function getAnonymousToken(draft) {
  if (draft.anonToken) return draft.anonToken;
  const token = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `anon-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return token;
}

async function apiRequest(path, payload, sessionSecret = null, anonToken = null) {
  const headers = { "Content-Type": "application/json" };
  if (anonToken && sessionSecret) {
    headers["X-Anon-Token"] = anonToken;
    headers["X-Session-Secret"] = sessionSecret;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  if (!response.ok) {
    const detail = typeof data.detail === "string" ? data.detail : `HTTP ${response.status}`;
    throw new Error(detail);
  }
  return data;
}

function extractQuestions(data) {
  const questions = data?.viva_questions || data?.questions || data?.viva?.questions || [];
  return Array.isArray(questions)
    ? questions.filter(question => typeof question === "string").slice(0, 3)
    : [];
}

function extractSubmissionId(data) {
  return data?.submission_id || data?.id || data?.submission?.id || null;
}

function CandidateSidebar({ taskSubmitted, submitted }) {
  const [activeHref, setActiveHref] = useState(() => {
    if (typeof window === "undefined") return "#assessment";
    const hash = window.location.hash;
    return ["#top", "#assessment", "#evidence-notes", "#viva", "#results"].includes(hash)
      ? hash
      : "#assessment";
  });
  const nav = [
    { href: "#top", label: "Dashboard", icon: "⌂" },
    { href: "#assessment", label: "My Assessment", icon: "▣" },
    { href: "#evidence-notes", label: "Evidence", icon: "◈" },
    { href: "#viva", label: "Viva", icon: "◌" },
    { href: "#results", label: "Results", icon: "✓" },
  ];

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash;
      if (["#top", "#assessment", "#evidence-notes", "#viva", "#results"].includes(hash)) {
        setActiveHref(hash);
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return (
    <aside className="jh-sidebar">
      <a className="jh-brand" href="#top" aria-label="JustHire home">
        <span className="jh-brand-mark">J</span>
        <span>
          <strong>JustHire</strong>
          <small>Hire with confidence</small>
        </span>
      </a>

      <nav className="jh-nav" aria-label="Candidate workspace">
        {nav.map((item) => (
          <a
            key={item.href}
            className={activeHref === item.href ? "jh-nav-link is-active" : "jh-nav-link"}
            href={item.href}
            onClick={() => setActiveHref(item.href)}
            aria-current={activeHref === item.href ? "page" : undefined}
          >
            <span className="jh-nav-icon" aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
          </a>
        ))}
      </nav>

      <div className="jh-sidebar-help">
        <span className="jh-help-icon">✦</span>
        <strong>Need help?</strong>
        <p>Support is available while you complete your assessment.</p>
        <a href="mailto:support@justhire.example">Get help →</a>
      </div>

      <div className="jh-sidebar-footer">
        <span className={submitted ? "jh-side-status is-done" : taskSubmitted ? "jh-side-status" : "jh-side-status is-live"}>
          <i aria-hidden="true" />
          {submitted ? "Assessment complete" : taskSubmitted ? "Viva in progress" : "Assessment active"}
        </span>
        <a href="#employer" className="jh-switch-workspace">Employer / Reviewer →</a>
      </div>
    </aside>
  );
}

export default function CandidateApp() {
  const draft = useMemo(() => getInitialDraft(STORAGE_KEY, STARTER_CSV), []);
  const [lang, setLang] = useState(draft.lang);
  const [csv, setCsv] = useState(draft.csv);
  const [checks, setChecks] = useState(draft.checks);
  const [answers, setAnswers] = useState(draft.answers);
  const [pasted, setPasted] = useState(draft.pasted);
  const [pasteEvents, setPasteEvents] = useState(draft.pasteEvents);
  const [secondsRemaining, setSecondsRemaining] = useState(draft.secondsRemaining);
  const [deadlineAt, setDeadlineAt] = useState(draft.deadlineAt);
  const [startedAt, setStartedAt] = useState(draft.startedAt);
  const [anonToken] = useState(() => getAnonymousToken(draft));
  const [sessionSecret, setSessionSecret] = useState(draft.sessionSecret);
  const [taskSubmitted, setTaskSubmitted] = useState(draft.taskSubmitted);
  const [submissionId, setSubmissionId] = useState(draft.submissionId);
  const [vivaQuestions, setVivaQuestions] = useState(draft.vivaQuestions.length ? draft.vivaQuestions : []);
  const [vivaStartedAt, setVivaStartedAt] = useState(draft.vivaStartedAt);
  const [vivaDeadlineAt, setVivaDeadlineAt] = useState(draft.vivaDeadlineAt);
  const [submitted, setSubmitted] = useState(draft.submitted);
  const [submissionStatus, setSubmissionStatus] = useState(draft.submissionStatus);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [tick, setTick] = useState(() => Date.now());
  const answerRefs = useRef([]);

  const t = copy[lang];
  const preview = previewCsv(csv);
  const fallbackQuestions = [t.q1, t.q2, t.q3];
  const rows = preview.rows.length;
  const running = Boolean(deadlineAt);
  const taskSeconds = running && deadlineAt ? secondsFromDeadline(deadlineAt, tick) : secondsRemaining;
  const vivaSeconds = vivaDeadlineAt ? secondsFromDeadline(vivaDeadlineAt, tick) : 0;
  const done = checks.filter(Boolean).length + (taskSubmitted ? 1 : 0) + (submitted ? 1 : 0);
  const total = 5;

  useEffect(() => {
    if (!running && !vivaDeadlineAt) return undefined;
    const id = window.setInterval(() => setTick(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [running, vivaDeadlineAt]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      saveDraft(STORAGE_KEY, {
        lang, csv, checks, answers, pasted, pasteEvents,
        secondsRemaining: running && deadlineAt ? secondsFromDeadline(deadlineAt) : secondsRemaining,
        deadlineAt, running, startedAt, anonToken, sessionSecret, taskSubmitted, submissionId,
        vivaQuestions, vivaStartedAt, vivaDeadlineAt, submitted, submissionStatus,
      });
    }, 350);
    return () => window.clearTimeout(id);
  }, [
    lang, csv, checks, answers, pasted, pasteEvents, secondsRemaining, deadlineAt,
    running, startedAt, anonToken, sessionSecret, taskSubmitted, submissionId, vivaQuestions,
    vivaStartedAt, vivaDeadlineAt, submitted, submissionStatus,
  ]);

  function toggleLanguage() {
    setLang(current => current === "en" ? "hi" : current === "hi" ? "mr" : "en");
  }

  async function ensureSession(forceRecovery = false) {
    if (sessionSecret && !forceRecovery) return { session_secret: sessionSecret };
    const data = await apiRequest("/candidate/session", { anon_token: anonToken });
    if (!data?.session_secret) {
      throw new Error("Assessment session could not be created.");
    }

    setSessionSecret(data.session_secret);

    // Recover an active Viva after a refresh, retry, or interrupted deployment.
    if (data?.submission_id && Array.isArray(data?.viva_questions) && data.viva_questions.length === 3) {
      setSubmissionId(data.submission_id);
      setTaskSubmitted(true);
      setVivaQuestions(data.viva_questions);
      if (typeof data.viva_started_at === "string") {
        const vivaStartMs = Date.parse(data.viva_started_at);
        const vivaStart = Number.isFinite(vivaStartMs) ? vivaStartMs : Date.now();
        setVivaStartedAt(data.viva_started_at);
        setVivaDeadlineAt(vivaStart + VIVA_SECONDS * 1000);
      }
    }

    return data;
  }

  async function startTimer() {
    if (taskSubmitted || submitted || running) return;
    setError("");
    try {
      await ensureSession();
      const now = Date.now();
      setStartedAt(current => current || new Date(now).toISOString());
      setDeadlineAt(now + taskSeconds * 1000);
    } catch (requestError) {
      setError(requestError?.message || t.apiRequired);
    }
  }

  function pauseTimer() {
    if (!running || !deadlineAt) return;
    const remaining = secondsFromDeadline(deadlineAt);
    setSecondsRemaining(remaining);
    setDeadlineAt(null);
  }

  function resetTimer() {
    if (taskSubmitted || submitted || sessionSecret) return;
    setDeadlineAt(null);
    setSecondsRemaining(TASK_SECONDS);
    setStartedAt(null);
  }

  function handlePaste(event) {
    const text = event.clipboardData?.getData("text") || "";
    const eventRecord = {
      at: new Date().toISOString(),
      pasted_chars: text.length,
    };
    setPasteEvents(current => [...current, eventRecord]);
    setPasted(current => current ? `${current}\n${text}` : text);
  }

  function validateTask() {
    if (preview.error) return t.invalidCsv;
    if (!checks.every(Boolean)) return t.checksRequired;
    if (!startedAt) return t.time + ": " + t.start;
    if (taskSeconds <= 0) return t.time + ": 00:00";
    return "";
  }

  async function submitTask() {
    setError("");
    const validationError = validateTask();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const payload = buildSubmissionPayload({
        anonToken, lang, csv, checks, pasteEvents, startedAt,
      });
      const sessionData = await ensureSession();
      const secret = sessionData?.session_secret || sessionSecret;
      const data = await apiRequest("/candidate/submit", payload, secret, anonToken);
      const questions = extractQuestions(data);
      const nextQuestions = questions.length === 3 ? questions : fallbackQuestions;
      const id = extractSubmissionId(data);
      const serverVivaStartedAt = typeof data?.viva_started_at === "string"
        ? data.viva_started_at
        : new Date().toISOString();
      const vivaStartMs = Date.parse(serverVivaStartedAt);
      const vivaStart = Number.isFinite(vivaStartMs) ? vivaStartMs : Date.now();
      setSubmissionId(id);
      setTaskSubmitted(true);
      setDeadlineAt(null);
      setSecondsRemaining(taskSeconds);
      setVivaQuestions(nextQuestions);
      setAnswers(["", "", ""]);
      setVivaStartedAt(serverVivaStartedAt);
      setVivaDeadlineAt(vivaStart + VIVA_SECONDS * 1000);
      setNotice(t.startViva);
    } catch (requestError) {
      setError(`${t.backendError} ${requestError?.message || ""}`.trim());
    } finally {
      setSubmitting(false);
    }
  }

  async function submitViva() {
    setError("");

    let currentSubmissionId = submissionId;
    let currentVivaStartedAt = vivaStartedAt;
    let currentVivaQuestions = vivaQuestions;
    let currentSessionSecret = sessionSecret;

    try {
      if (!currentSubmissionId || !currentVivaStartedAt || currentVivaQuestions.length !== 3) {
        const recovered = await ensureSession(true);
        currentSessionSecret = recovered?.session_secret || currentSessionSecret;
        currentSubmissionId = recovered?.submission_id || currentSubmissionId;
        currentVivaStartedAt = recovered?.viva_started_at || currentVivaStartedAt;
        currentVivaQuestions = Array.isArray(recovered?.viva_questions)
          ? recovered.viva_questions
          : currentVivaQuestions;
      }
    } catch (requestError) {
      setError(requestError?.message || t.apiRequired);
      return;
    }

    const liveTextareas = typeof document !== "undefined"
      ? Array.from(document.querySelectorAll(".jh-question textarea"))
      : [];
    const currentAnswers = currentVivaQuestions.map((_, index) => {
      const liveValue = liveTextareas[index]?.value;
      return typeof liveValue === "string" ? liveValue : (answers[index] || "");
    });
    setAnswers(currentAnswers);

    const currentVivaStartMs = Date.parse(currentVivaStartedAt || "");
    const currentVivaSeconds = Number.isFinite(currentVivaStartMs)
      ? secondsFromDeadline(currentVivaStartMs + VIVA_SECONDS * 1000)
      : 0;

    if (!currentSubmissionId || !currentVivaStartedAt || currentVivaQuestions.length !== 3) {
      setError(t.apiRequired);
      return;
    }
    if (currentVivaSeconds <= 0) {
      setError(t.vivaTime + ": 00");
      return;
    }
    if (currentAnswers.length !== currentVivaQuestions.length || !currentAnswers.every(answer => answer.trim())) {
      setError(t.answersRequired);
      return;
    }

    setSubmitting(true);
    try {
      const payload = buildVivaPayload({
        anonToken,
        submissionId: currentSubmissionId,
        lang,
        questions: currentVivaQuestions,
        answers: currentAnswers,
        startedAt: currentVivaStartedAt,
      });
      const data = await apiRequest("/candidate/viva", payload, currentSessionSecret, anonToken);
      setSubmissionStatus(data?.status || data?.verification_status || "CLEAN");
      setSubmitted(true);
      setVivaDeadlineAt(null);
      setNotice("");
    } catch (requestError) {
      setError(`${t.backendError} ${requestError?.message || ""}`.trim());
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="jh-app">
        <CandidateSidebar taskSubmitted={taskSubmitted} submitted={submitted} />
        <div className="jh-main">
          <header className="jh-topbar">
            <div>
              <span className="jh-top-kicker">Candidate workspace</span>
              <strong>Assessment centre</strong>
            </div>
            <div className="jh-top-actions">
              <span className="jh-subtitle">Proof over pedigree</span>
              <button className="jh-lang" onClick={toggleLanguage}>{t.language}</button>
            </div>
          </header>

          <section className="jh-success jh-success-panel" id="results">
            <div className="jh-success-icon">✓</div>
            <span className="jh-success-kicker">Verification complete</span>
            <h1>{t.submitted}</h1>
            <p>{t.submittedHint}</p>
            <div className="jh-result-card">
              <span>Verification status</span>
              <strong>{submissionStatus || "CLEAN"}</strong>
              <small>Your work was sent to the assessment service for verification.</small>
            </div>
            <ProofCredential token={anonToken} compact />
            <button
              className="jh-primary"
              onClick={() => {
                setSubmitted(false);
                setTaskSubmitted(true);
                setNotice("");
              }}
            >
              {t.back}
            </button>
          </section>
          <div className="jh-bottom-note">JustHire · Proof over pedigree</div>
        </div>
      </div>
    );
  }

  const stepper = [
    { label: "Task", done: Boolean(startedAt) },
    { label: "Checkpoints", done: checks.every(Boolean) },
    { label: "Evidence", done: pasteEvents.length > 0 },
    { label: "Viva", done: Boolean(taskSubmitted) },
    { label: "Verification", done: Boolean(submitted) },
  ];
  const activeStep = stepper.findIndex((step) => !step.done);

  return (
    <div className="jh-app">
      <CandidateSidebar t={t} taskSubmitted={taskSubmitted} submitted={submitted} />
      <div className="jh-main">
        <header className="jh-topbar">
          <div>
            <span className="jh-top-kicker">Candidate workspace</span>
            <strong>Assessment centre</strong>
          </div>
          <div className="jh-top-actions">
            <span className="jh-subtitle">Proof over pedigree</span>
            <button className="jh-lang" onClick={toggleLanguage}>{t.language}</button>
          </div>
        </header>

        <section className="jh-hero" id="top">
          <div className="jh-hero-copy">
            <div className="jh-eyebrow">SKILL-FIRST ASSESSMENT · FH-4</div>
            <h1>{taskSubmitted ? "Explain your work with confidence." : "Prove your skills. Get hired on evidence."}</h1>
            <p>{t.taskDesc}</p>
            <div className="jh-hero-badges">
              <span className="jh-badge"><i className="jh-badge-dot" /> Blind &amp; skill-first</span>
              <span className="jh-badge">90-second viva</span>
              <span className="jh-badge">AI + human review</span>
            </div>
          </div>

          <div className="jh-timer-card">
            <div className="jh-timer-status"><i /> {taskSubmitted ? "Viva session active" : "Assessment active"}</div>
            <span className="jh-timer-label">{taskSubmitted ? t.vivaTime : t.time}</span>
            <strong className="jh-timer">{taskSubmitted
              ? `${String(Math.floor(vivaSeconds / 60)).padStart(2, "0")}:${String(vivaSeconds % 60).padStart(2, "0")}`
              : `${String(Math.floor(taskSeconds / 60)).padStart(2, "0")}:${String(taskSeconds % 60).padStart(2, "0")}`}</strong>
            {!taskSubmitted && (
              <div className="jh-timer-actions">
                <button onClick={() => running ? pauseTimer() : startTimer()} disabled={submitted || submitting}>
                  {running ? t.pause : t.start}
                </button>
                <button onClick={resetTimer} disabled={submitted || taskSubmitted || Boolean(sessionSecret)}>{t.reset}</button>
              </div>
            )}
          </div>
        </section>

        <section className="jh-progress-card" aria-label="Assessment progress">
          <div className="jh-progress-head">
            <div>
              <span className="jh-section-kicker">YOUR PROGRESS</span>
              <strong>{done}/{total} steps complete</strong>
            </div>
            <span>{Math.round((done / total) * 100)}%</span>
          </div>
          <div className="jh-progress-track"><div style={{ width: `${(done / total) * 100}%` }} /></div>
          <div className="jh-stepper">
            {stepper.map((step, index) => (
              <div className="jh-step-item" key={step.label}>
                <div className={step.done ? "jh-step-dot is-done" : index === activeStep ? "jh-step-dot is-active" : "jh-step-dot"}>
                  {step.done ? "✓" : index + 1}
                </div>
                <span>{step.label}</span>
                {index < stepper.length - 1 ? <i className="jh-step-line" /> : null}
              </div>
            ))}
          </div>
        </section>

        {error && <div className="jh-error" role="alert">{error}</div>}
        {notice && !error && <div className="jh-notice" role="status">{notice}</div>}

        <div className="jh-grid">
          <section className="jh-card jh-wide jh-task-card" id="assessment">
            <div className="jh-card-head">
              <div><span className="jh-step">01</span><div><span className="jh-card-kicker">CURRENT TASK</span><h2>{t.editor}</h2></div></div>
              <span className="jh-chip">{t.csvRows}: {rows}</span>
            </div>
            <p className="jh-muted">{t.csvHint}</p>
            <textarea className="jh-csv" spellCheck="false" value={csv} onChange={event => setCsv(event.target.value)} aria-label={t.editor} disabled={taskSubmitted || submitting} />
            <div className="jh-table-preview">
              <strong>{lang === "en" ? "Live preview" : lang === "hi" ? "लाइव प्रीव्यू" : "लाईव्ह प्रिव्ह्यू"}</strong>
              {preview.error ? <p className="jh-error-inline">{preview.error}</p> : (
                <div className="jh-table-scroll">
                  <table>
                    <thead><tr>{preview.headers.map(header => <th scope="col" key={header}>{header}</th>)}</tr></thead>
                    <tbody>{preview.rows.slice(0, 5).map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <section className="jh-card" id="evidence">
            <div className="jh-card-head"><div><span className="jh-step">02</span><div><span className="jh-card-kicker">CHECKPOINTS</span><h2>{t.checkpoints}</h2></div></div></div>
            <div className="jh-check-list">
              {t.checkpointItems.map((item, i) => (
                <label className="jh-check" key={i}>
                  <input type="checkbox" checked={Boolean(checks[i])} onChange={event => setChecks(old => old.map((value, index) => index === i ? event.target.checked : value))} disabled={taskSubmitted || submitting} />
                  <span className="jh-check-box">{checks[i] ? "✓" : ""}</span><span className={checks[i] ? "is-done" : ""}>{item}</span>
                </label>
              ))}
            </div>
          </section>

          <section className="jh-card" id="evidence-notes">
            <div className="jh-card-head"><div><span className="jh-step">03</span><div><span className="jh-card-kicker">EVIDENCE</span><h2>{t.paste}</h2></div></div><span className="jh-chip">{pasteEvents.length ? t.evidence : t.working}</span></div>
            <p className="jh-muted">{t.pasteHint}</p>
            <textarea
              className="jh-input-area"
              value={pasted}
              onChange={event => setPasted(event.target.value)}
              onPaste={handlePaste}
              placeholder={t.pastePlaceholder}
              disabled={taskSubmitted || submitting}
            />
            <div className="jh-footnote">{pasteEvents.reduce((totalChars, event) => totalChars + event.pasted_chars, 0)} {lang === "en" ? "pasted characters tracked" : lang === "hi" ? "पेस्ट किए अक्षर ट्रैक हुए" : "पेस्ट केलेले अक्षर ट्रॅक झाले"}</div>
          </section>

          <section className="jh-card jh-wide" id="viva">
            <div className="jh-card-head"><div><span className="jh-step">04</span><div><span className="jh-card-kicker">QUICK VIVA</span><h2>{t.viva}</h2></div></div><span className="jh-chip">{taskSubmitted ? `${vivaSeconds}s` : "After task submission"}</span></div>
            <p className="jh-muted">{t.vivaHint}</p>
            <div className="jh-viva-banner">
              <span className="jh-viva-icon">◌</span>
              <div><strong>{taskSubmitted ? "Viva session is live" : "Your viva unlocks after the task"}</strong><span>{taskSubmitted ? "Answer all three questions before the timer ends." : "Complete the task and checkpoints to unlock your verification round."}</span></div>
            </div>
            <div className={`jh-questions ${!taskSubmitted ? "jh-locked" : ""}`}>
              {vivaQuestions.map((question, i) => (
                <label className="jh-question" key={i}>
                  <span>{i + 1}. {question}</span>
                  <textarea
                    ref={element => { answerRefs.current[i] = element; }}
                    defaultValue={answers[i] || ""}
                    onInput={event => setAnswers(old => old.map((value, index) => index === i ? event.target.value : value))}
                    placeholder={t.answer}
                    rows="2"
                    disabled={!taskSubmitted || submitting || vivaSeconds <= 0}
                  />
                </label>
              ))}
            </div>
          </section>
        </div>

        <div className="jh-trust-banner" id="results">
          <span className="jh-trust-icon">✓</span>
          <div><strong>Your submission is designed for fair verification.</strong><span>Anonymous evidence is reviewed with automated checks and human oversight.</span></div>
          <span className="jh-trust-spark">✦</span>
        </div>

        <footer className="jh-submit-bar">
          <div>
            <span className="jh-save-dot" />
            {notice || (taskSubmitted ? t.startViva : (lang === "en" ? "Your work stays in this browser until submitted." : lang === "hi" ? "सबमिट होने तक आपका काम इसी ब्राउज़र में रहेगा।" : "सबमिट होईपर्यंत तुमचे काम या ब्राउझरमध्ये राहील."))}
          </div>
          <div className="jh-submit-actions">
            <button className="jh-secondary" onClick={() => { setError(""); setNotice(t.saved); saveDraft(STORAGE_KEY, { lang, csv, checks, answers, pasted, pasteEvents, secondsRemaining: taskSeconds, deadlineAt, running, startedAt, anonToken, sessionSecret, taskSubmitted, submissionId, vivaQuestions, vivaStartedAt, vivaDeadlineAt, submitted, submissionStatus }); }} disabled={submitting}>{t.save}</button>
            <button className="jh-primary" onClick={taskSubmitted ? submitViva : submitTask} disabled={submitting || (taskSubmitted && vivaSeconds <= 0)}>
              {submitting ? "…" : taskSubmitted ? t.submitViva : t.submitTask} <span>→</span>
            </button>
          </div>
        </footer>

        <div className="jh-bottom-note">JustHire · Proof over pedigree</div>
      </div>
    </div>
  );
}
