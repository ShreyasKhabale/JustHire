import { useEffect, useState } from "react";
import CandidateApp from "./pages/candidate/CandidateApp";
import EmployerApp from "./pages/employer/EmployerApp";
import "./App.css";

function readRole() {
  if (typeof window === "undefined") return "candidate";
  return window.location.hash.toLowerCase().includes("employer") ||
    window.location.hash.toLowerCase().includes("reviewer")
    ? "employer"
    : "candidate";
}

export default function App() {
  const [role, setRole] = useState(readRole);

  useEffect(() => {
    const onHashChange = () => setRole(readRole());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  function switchRole(nextRole) {
    window.location.hash = nextRole === "employer" ? "employer" : "candidate";
    setRole(nextRole);
  }

  return (
    <>
      <nav className="jh-role-switcher" aria-label="JustHire workspace">
        <button
          type="button"
          className={role === "candidate" ? "is-active" : ""}
          onClick={() => switchRole("candidate")}
          aria-pressed={role === "candidate"}
        >
          Candidate
        </button>
        <button
          type="button"
          className={role === "employer" ? "is-active" : ""}
          onClick={() => switchRole("employer")}
          aria-pressed={role === "employer"}
        >
          Employer / Reviewer
        </button>
      </nav>
      {role === "employer" ? <EmployerApp /> : <CandidateApp />}
    </>
  );
}
