"use client";

import Image from "next/image";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

interface StudentQuestion {
  question_id: string;
  student_view: { question_text: string; choices?: string[] };
}

interface ActiveAttempt {
  status: "ACTIVE";
  identity: { email: string; name?: string };
  assessment: {
    title: string;
    instructions?: string;
    passage?: string;
    questions: StudentQuestion[];
  };
  attemptSessionToken: string;
  attemptExpiresAt: string;
  durationMinutes: number | null;
  readAloud: string;
  resumed: boolean;
}

interface BootstrapResponse {
  status: "ROLL_NUMBER_REQUIRED" | "SUBMITTED" | "ACTIVE";
  identity: { email: string; name?: string };
  assessment: ActiveAttempt["assessment"] | { code: string; title?: string; questions?: number };
  attemptSessionToken?: string;
  attemptExpiresAt?: string;
  durationMinutes?: number | null;
  readAloud?: string;
  resumed?: boolean;
  score?: number;
  submittedAt?: string;
  message?: string;
}

const ACTIVE_STORAGE_KEY = "eduvero_classroom_active_attempt_v1";
const LAUNCH_STORAGE_KEY = "eduvero_classroom_launch_token_v1";

function choiceLabel(index: number): string {
  return String.fromCharCode(65 + index);
}

function AttemptContent() {
  const searchParams = useSearchParams();
  const queryToken = searchParams.get("token") || "";
  const [launchToken, setLaunchToken] = useState("");
  const [attempt, setAttempt] = useState<ActiveAttempt | null>(null);
  const [phase, setPhase] = useState<"loading" | "roll" | "ready" | "active" | "submitting" | "submitted" | "error">("loading");
  const [rollNumber, setRollNumber] = useState("");
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [score, setScore] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const applyBootstrap = useCallback((body: BootstrapResponse) => {
    if (body.status === "ROLL_NUMBER_REQUIRED") {
      setMessage(body.message || "Enter the private Eduvero roll number provided by your teacher.");
      setPhase("roll");
      return;
    }
    if (body.status === "SUBMITTED") {
      setScore(typeof body.score === "number" ? body.score : null);
      setMessage("This Classroom activity has already been submitted to Eduvero.");
      setPhase("submitted");
      sessionStorage.removeItem(ACTIVE_STORAGE_KEY);
      sessionStorage.removeItem(LAUNCH_STORAGE_KEY);
      return;
    }
    if (!body.attemptSessionToken || !body.attemptExpiresAt || !("questions" in body.assessment)) {
      throw new Error("Eduvero returned an incomplete assessment session.");
    }
    const active: ActiveAttempt = {
      status: "ACTIVE",
      identity: body.identity,
      assessment: body.assessment as ActiveAttempt["assessment"],
      attemptSessionToken: body.attemptSessionToken,
      attemptExpiresAt: body.attemptExpiresAt,
      durationMinutes: body.durationMinutes ?? null,
      readAloud: body.readAloud || "No read aloud",
      resumed: body.resumed === true,
    };
    setAttempt(active);
    setAnswers(Object.fromEntries(active.assessment.questions.map((question) => [question.question_id, null])));
    sessionStorage.setItem(ACTIVE_STORAGE_KEY, JSON.stringify(active));
    setPhase("ready");
  }, []);

  const bootstrap = useCallback(async (token: string, explicitRollNumber?: string) => {
    setPhase("loading");
    setMessage("");
    try {
      const response = await fetch("/api/classroom/attempts/bootstrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, ...(explicitRollNumber ? { rollNumber: explicitRollNumber } : {}) }),
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to start this assessment.");
      applyBootstrap(body as BootstrapResponse);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to start this assessment.");
      setPhase("error");
    }
  }, [applyBootstrap]);

  useEffect(() => {
    if (queryToken) {
      setLaunchToken(queryToken);
      sessionStorage.setItem(LAUNCH_STORAGE_KEY, queryToken);
      window.history.replaceState({}, "", "/classroom/attempt");
      void bootstrap(queryToken);
      return;
    }
    const storedAttempt = sessionStorage.getItem(ACTIVE_STORAGE_KEY);
    if (storedAttempt) {
      try {
        const active = JSON.parse(storedAttempt) as ActiveAttempt;
        if (new Date(active.attemptExpiresAt).getTime() > Date.now()) {
          setAttempt(active);
          setAnswers(Object.fromEntries(active.assessment.questions.map((question) => [question.question_id, null])));
          setPhase("ready");
          return;
        }
      } catch {
        sessionStorage.removeItem(ACTIVE_STORAGE_KEY);
      }
    }
    const storedLaunch = sessionStorage.getItem(LAUNCH_STORAGE_KEY) || "";
    if (storedLaunch) {
      setLaunchToken(storedLaunch);
      void bootstrap(storedLaunch);
      return;
    }
    setMessage("This assessment must be opened from Google Classroom.");
    setPhase("error");
  }, [bootstrap, queryToken]);

  useEffect(() => {
    if (!attempt || !["ready", "active"].includes(phase)) return;
    const update = () => {
      const seconds = Math.max(0, Math.floor((new Date(attempt.attemptExpiresAt).getTime() - Date.now()) / 1000));
      setRemainingSeconds(seconds);
      if (seconds === 0 && phase === "active") {
        setMessage("The Eduvero assessment session has expired.");
        setPhase("error");
      }
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [attempt, phase]);

  const beginAssessment = async () => {
    try {
      await document.documentElement.requestFullscreen?.();
    } catch {
      // Browser or device policy can block fullscreen; the assessment remains usable.
    }
    setPhase("active");
  };

  const submit = async () => {
    if (!attempt) return;
    setPhase("submitting");
    setMessage("");
    try {
      const response = await fetch("/api/classroom/attempts/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attemptSessionToken: attempt.attemptSessionToken, responses: answers }),
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to submit this assessment.");
      setScore(typeof body.score === "number" ? body.score : null);
      setMessage("Your work was submitted to Eduvero. Return to Classroom and use Classroom’s Turn in button.");
      setPhase("submitted");
      sessionStorage.removeItem(ACTIVE_STORAGE_KEY);
      sessionStorage.removeItem(LAUNCH_STORAGE_KEY);
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to submit this assessment.");
      setPhase("active");
    }
  };

  const unanswered = useMemo(
    () => attempt?.assessment.questions.filter((question) => !answers[question.question_id]).length || 0,
    [answers, attempt],
  );
  const formattedTime = remainingSeconds === null
    ? ""
    : `${Math.floor(remainingSeconds / 60)}:${String(remainingSeconds % 60).padStart(2, "0")}`;

  return (
    <main className="min-h-screen bg-[#050a0f] px-4 py-8 text-white">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative h-14 w-14 overflow-hidden rounded-2xl bg-white">
              <Image src="/adaptive-icon.png" alt="Eduvero" fill className="object-contain" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-400">Google Classroom · Secure assessment</p>
              <h1 className="mt-1 text-2xl font-bold">{attempt?.assessment.title || "Eduvero Student"}</h1>
            </div>
          </div>
          {formattedTime && <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 font-mono text-lg">{formattedTime}</div>}
        </header>

        <section className="glass-card rounded-[2rem] p-6 md:p-8">
          {phase === "loading" && <p role="status">Verifying your Google account and Classroom submission…</p>}

          {phase === "roll" && (
            <form className="mx-auto max-w-md space-y-5" onSubmit={(event) => { event.preventDefault(); if (launchToken) void bootstrap(launchToken, rollNumber); }}>
              <div>
                <h2 className="text-2xl font-bold">Connect your Eduvero enrollment</h2>
                <p className="mt-2 text-sm text-white/55">{message}</p>
              </div>
              <label className="block">
                <span className="mb-2 block text-xs font-bold uppercase tracking-widest text-white/50">Eduvero roll number</span>
                <input value={rollNumber} onChange={(event) => setRollNumber(event.target.value.toUpperCase())} placeholder="EDU-12345" pattern="EDU-[0-9]{5}" maxLength={9} autoComplete="off" required className="glass-input w-full rounded-2xl px-5 py-4 font-mono text-lg uppercase" />
              </label>
              <button className="w-full rounded-2xl bg-cyan-500 px-5 py-4 font-bold text-[#021a1d] hover:bg-cyan-400">Verify and continue</button>
            </form>
          )}

          {phase === "ready" && attempt && (
            <div className="mx-auto max-w-xl text-center">
              <p className="text-sm text-white/55">Verified as <span className="font-semibold text-white">{attempt.identity.email}</span></p>
              <h2 className="mt-5 text-2xl font-bold">{attempt.assessment.title}</h2>
              <p className="mt-2 text-white/50">{attempt.assessment.questions.length} questions{attempt.resumed ? " · resumed attempt" : ""}</p>
              <button onClick={() => void beginAssessment()} className="mt-8 w-full rounded-2xl bg-cyan-500 px-5 py-4 font-bold text-[#021a1d] hover:bg-cyan-400">Begin assessment</button>
            </div>
          )}

          {(phase === "active" || phase === "submitting") && attempt && (
            <div className="space-y-6">
              {attempt.assessment.instructions && <p className="rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-white/65">{attempt.assessment.instructions}</p>}
              {attempt.assessment.passage && <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-5"><h2 className="font-bold">Passage</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-white/70">{attempt.assessment.passage}</p></div>}
              {attempt.assessment.questions.map((question, questionIndex) => {
                const choices = question.student_view.choices || [];
                return (
                  <fieldset key={question.question_id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5" disabled={phase === "submitting"}>
                    <legend className="px-2 font-bold">{questionIndex + 1}. {question.student_view.question_text}</legend>
                    {choices.length > 0 ? (
                      <div className="mt-4 space-y-3">
                        {choices.map((choice, choiceIndex) => {
                          const label = choiceLabel(choiceIndex);
                          return (
                            <label key={label} className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 p-4 hover:bg-white/5">
                              <input type="radio" name={question.question_id} value={label} checked={answers[question.question_id] === label} onChange={() => setAnswers((current) => ({ ...current, [question.question_id]: label }))} />
                              <span className="font-bold text-cyan-300">{label}</span><span className="text-sm text-white/75">{choice}</span>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <textarea value={answers[question.question_id] || ""} onChange={(event) => setAnswers((current) => ({ ...current, [question.question_id]: event.target.value }))} className="glass-input mt-4 min-h-32 w-full rounded-2xl p-4" maxLength={10_000} />
                    )}
                  </fieldset>
                );
              })}
              {message && <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/10 p-4 text-sm text-red-100">{message}</p>}
              <button onClick={() => void submit()} disabled={phase === "submitting"} className="w-full rounded-2xl bg-cyan-500 px-5 py-4 font-bold text-[#021a1d] hover:bg-cyan-400 disabled:opacity-50">{phase === "submitting" ? "Submitting…" : unanswered > 0 ? `Submit with ${unanswered} unanswered` : "Submit answers"}</button>
            </div>
          )}

          {phase === "submitted" && (
            <div className="mx-auto max-w-xl text-center"><div className="text-5xl">✓</div><h2 className="mt-5 text-2xl font-bold">Assessment submitted</h2>{score !== null && <p className="mt-4 text-4xl font-black text-cyan-400">{score}%</p>}<p className="mt-5 text-sm leading-6 text-white/60">{message}</p></div>
          )}

          {phase === "error" && (
            <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5"><h2 className="font-bold">Unable to open assessment</h2><p className="mt-2 text-sm text-red-100/75">{message}</p></div>
          )}
        </section>
      </div>
    </main>
  );
}

export default function ClassroomAttemptPage() {
  return <Suspense fallback={null}><AttemptContent /></Suspense>;
}
