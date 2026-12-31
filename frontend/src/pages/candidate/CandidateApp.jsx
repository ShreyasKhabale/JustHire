import { useEffect, useMemo, useState } from "react";
import "./CandidateApp.css";

const starterCsv = `candidate_id,skill,score,status
C001,Communication,85,Verified
C002,Problem Solving,92,Verified
C003,Teamwork,78,Pending`;

const copy = {
  en: {
    brand: "JustHire", subtitle: "Candidate workspace", task: "Your task",
    taskName: "Review candidate skills data", taskDesc: "Clean the CSV, verify the entries, and prepare a short explanation of your decisions.",
    time: "Time remaining", start: "Start", pause: "Pause", reset: "Reset",
    editor: "CSV editor", csvHint: "Edit the sample data below. Your changes are saved as a draft on this device.",
    checkpoints: "Checkpoints", checkpointItems: ["Inspect the CSV columns and rows", "Correct or flag inconsistent entries", "Save your draft before submitting"],
    paste: "Paste evidence", pasteHint: "Paste text you used while working. It will be recorded in this session as evidence.",
    pastePlaceholder: "Click here and paste your working notes or copied text…",
    viva: "Quick viva", vivaHint: "Answer these short questions about your work.",
    q1: "What issue did you notice in the data?", q2: "How did you decide which entries needed attention?", q3: "What would you verify before final submission?",
    answer: "Your answer…", save: "Save draft", submit: "Submit task", saved: "Draft saved on this device",
    language: "हिन्दी", progress: "Progress", evidence: "Evidence captured", submitted: "Task submitted!",
    submittedHint: "Your task and viva answers have been saved in this browser.", confirm: "Confirm submission",
    csvRows: "CSV rows", complete: "complete", working: "In progress"
  },
  hi: {
    brand: "JustHire", subtitle: "उम्मीदवार कार्यक्षेत्र", task: "आपका कार्य",
    taskName: "उम्मीदवारों के कौशल डेटा की जाँच करें", taskDesc: "CSV को साफ़ करें, एंट्री सत्यापित करें और अपने निर्णयों का छोटा विवरण तैयार करें।",
    time: "बचा हुआ समय", start: "शुरू करें", pause: "रोकें", reset: "रीसेट",
    editor: "CSV एडिटर", csvHint: "नीचे दिया डेटा एडिट करें। बदलाव इस डिवाइस पर ड्राफ्ट के रूप में सेव होंगे।",
    checkpoints: "चेकपॉइंट", checkpointItems: ["CSV के कॉलम और पंक्तियाँ देखें", "गलत या असंगत एंट्री सुधारें या चिन्हित करें", "सबमिट करने से पहले ड्राफ्ट सेव करें"],
    paste: "पेस्ट एविडेंस", pasteHint: "काम करते समय इस्तेमाल किया गया टेक्स्ट यहाँ पेस्ट करें।",
    pastePlaceholder: "अपने नोट्स या कॉपी किया हुआ टेक्स्ट यहाँ पेस्ट करें…",
    viva: "छोटा वाइवा", vivaHint: "अपने काम के बारे में इन छोटे सवालों के जवाब दें।",
    q1: "डेटा में आपको कौन-सी समस्या दिखी?", q2: "आपने कैसे तय किया कि किन एंट्री पर ध्यान देना है?", q3: "अंतिम सबमिशन से पहले आप क्या सत्यापित करेंगे?",
    answer: "अपना जवाब लिखें…", save: "ड्राफ्ट सेव करें", submit: "कार्य सबमिट करें", saved: "ड्राफ्ट इस डिवाइस पर सेव हुआ",
    language: "English", progress: "प्रगति", evidence: "एविडेंस कैप्चर", submitted: "कार्य सबमिट हो गया!",
    submittedHint: "आपका कार्य और वाइवा जवाब इस ब्राउज़र में सेव हो गए हैं।", confirm: "सबमिशन कन्फर्म करें",
    csvRows: "CSV पंक्तियाँ", complete: "पूरे", working: "जारी है"
  }
};

const initial = () => {
  try { return JSON.parse(localStorage.getItem("justhire-bhagyashree-draft") || "{}"); }
  catch { return {}; }
};

export default function CandidateApp() {
  const draft = useMemo(initial, []);
  const [lang, setLang] = useState(draft.lang || "en");
  const [csv, setCsv] = useState(draft.csv || starterCsv);
  const [checks, setChecks] = useState(draft.checks || [false, false, false]);
  const [answers, setAnswers] = useState(draft.answers || ["", "", ""]);
  const [pasted, setPasted] = useState(draft.pasted || "");
  const [seconds, setSeconds] = useState(draft.seconds ?? 25 * 60);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState("");
  const [submitted, setSubmitted] = useState(Boolean(draft.submitted));

  const t = copy[lang];
  const rows = Math.max(0, csv.trim().split(/\r?\n/).length - 1);
  const done = checks.filter(Boolean).length + (answers.every(a => a.trim()) ? 1 : 0);
  const total = 4;
  const timeText = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  useEffect(() => {
    if (!running || seconds <= 0) return;
    const id = setInterval(() => setSeconds(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [running, seconds]);

  useEffect(() => {
    if (seconds === 0) setRunning(false);
  }, [seconds]);

  function saveDraft(showNotice = true) {
    const data = { lang, csv, checks, answers, pasted, seconds, submitted };
    localStorage.setItem("justhire-bhagyashree-draft", JSON.stringify(data));
    if (showNotice) {
      setNotice(t.saved);
      setTimeout(() => setNotice(""), 2500);
    }
  }

  function submitTask() {
    const data = { lang, csv, checks, answers, pasted, seconds, submitted: true, submittedAt: new Date().toISOString() };
    localStorage.setItem("justhire-bhagyashree-draft", JSON.stringify(data));
    setSubmitted(true);
    setRunning(false);
  }

  return (
    <main className="jh-shell">
      <header className="jh-topbar">
        <a className="jh-logo" href="#top" aria-label="JustHire home"><span className="jh-mark">J</span><span>{t.brand}</span></a>
        <div className="jh-top-actions"><span className="jh-subtitle">{t.subtitle}</span><button className="jh-lang" onClick={() => setLang(lang === "en" ? "hi" : "en")}>{t.language}</button></div>
      </header>

      {submitted ? (
        <section className="jh-success"><div className="jh-success-icon">✓</div><h1>{t.submitted}</h1><p>{t.submittedHint}</p><button className="jh-primary" onClick={() => { setSubmitted(false); localStorage.setItem("justhire-bhagyashree-draft", JSON.stringify({ lang, csv, checks, answers, pasted, seconds, submitted: false })); }}>{lang === "en" ? "Back to workspace" : "वापस जाएँ"}</button></section>
      ) : (
        <>
          <section className="jh-welcome" id="top">
            <div><div className="jh-eyebrow">CANDIDATE TASK · FH-4</div><h1>{t.taskName}</h1><p>{t.taskDesc}</p></div>
            <div className="jh-timer"><span className="jh-timer-label">◷ {t.time}</span><strong>{timeText}</strong><div className="jh-timer-actions"><button onClick={() => setRunning(!running)}>{running ? t.pause : t.start}</button><button onClick={() => { setRunning(false); setSeconds(1500); }}>{t.reset}</button></div></div>
          </section>

          <section className="jh-progress-card">
            <div className="jh-progress-head"><strong>{t.progress}</strong><span>{done}/{total} {t.complete}</span></div>
            <div className="jh-progress-track"><div style={{ width: `${(done / total) * 100}%` }} /></div>
          </section>

          <div className="jh-grid">
            <section className="jh-card jh-wide">
              <div className="jh-card-head"><div><span className="jh-step">01</span><h2>{t.editor}</h2></div><span className="jh-chip">{t.csvRows}: {rows}</span></div>
              <p className="jh-muted">{t.csvHint}</p>
              <textarea className="jh-csv" spellCheck="false" value={csv} onChange={e => setCsv(e.target.value)} aria-label="CSV editor" />
              <div className="jh-table-preview"><strong>{lang === "en" ? "Live preview" : "लाइव प्रीव्यू"}</strong><div className="jh-table-scroll"><table><tbody>{csv.split(/\r?\n/).slice(0, 6).map((line, i) => <tr key={i}>{line.split(",").map((cell, j) => i === 0 ? <th key={j}>{cell}</th> : <td key={j}>{cell}</td>)}</tr>)}</tbody></table></div></div>
            </section>

            <section className="jh-card">
              <div className="jh-card-head"><div><span className="jh-step">02</span><h2>{t.checkpoints}</h2></div></div>
              <div className="jh-check-list">{t.checkpointItems.map((item, i) => <label className="jh-check" key={i}><input type="checkbox" checked={checks[i]} onChange={e => setChecks(old => old.map((v, n) => n === i ? e.target.checked : v))} /><span className="jh-check-box">{checks[i] ? "✓" : ""}</span><span className={checks[i] ? "is-done" : ""}>{item}</span></label>)}</div>
            </section>

            <section className="jh-card">
              <div className="jh-card-head"><div><span className="jh-step">03</span><h2>{t.paste}</h2></div><span className="jh-chip">{pasted ? t.evidence : t.working}</span></div>
              <p className="jh-muted">{t.pasteHint}</p>
              <textarea className="jh-input-area" value={pasted} onChange={e => setPasted(e.target.value)} onPaste={e => { const text = e.clipboardData.getData("text"); setPasted(old => old ? `${old}\n${text}` : text); }} placeholder={t.pastePlaceholder} />
              <div className="jh-footnote">{pasted.length} {lang === "en" ? "characters captured" : "अक्षर कैप्चर हुए"}</div>
            </section>

            <section className="jh-card jh-wide">
              <div className="jh-card-head"><div><span className="jh-step">04</span><h2>{t.viva}</h2></div></div>
              <p className="jh-muted">{t.vivaHint}</p>
              <div className="jh-questions">{[t.q1, t.q2, t.q3].map((q, i) => <label className="jh-question" key={i}><span>{i + 1}. {q}</span><textarea value={answers[i]} onChange={e => setAnswers(old => old.map((v, n) => n === i ? e.target.value : v))} placeholder={t.answer} rows="2" /></label>)}</div>
            </section>
          </div>

          <footer className="jh-submit-bar"><div><span className="jh-save-dot" />{notice || (lang === "en" ? "Your work stays in this browser until submitted." : "सबमिट होने तक आपका काम इसी ब्राउज़र में रहेगा।")}</div><div className="jh-submit-actions"><button className="jh-secondary" onClick={() => saveDraft()}>{t.save}</button><button className="jh-primary" onClick={submitTask}>{t.submit} <span>→</span></button></div></footer>
        </>
      )}
      <div className="jh-bottom-note">JustHire · Proof over pedigree</div>
    </main>
  );
}
