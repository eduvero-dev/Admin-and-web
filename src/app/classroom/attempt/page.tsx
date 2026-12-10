"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";

interface AttemptBootstrap {
  identity: {
    email: string;
    name?: string;
  };
  assessment: {
    code: string;
    title: string;
    questions: number;
  };
  classroom: {
    submissionId: string;
  };
  status: "ENROLLMENT_LINK_REQUIRED";
}

function AttemptContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [attempt, setAttempt] = useState<AttemptBootstrap | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) {
      setError("This assessment must be opened from Google Classroom.");
      return;
    }

    const controller = new AbortController();
    fetch("/api/classroom/attempts/bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Unable to open this assessment.");
        return body as AttemptBootstrap;
      })
      .then((body) => {
        setAttempt(body);
        window.history.replaceState({}, "", "/classroom/attempt");
      })
      .catch((requestError) => {
        if (requestError instanceof DOMException && requestError.name === "AbortError") return;
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to open this assessment.",
        );
      });

    return () => controller.abort();
  }, [token]);

  return (
    <main className="min-h-screen bg-[#050a0f] px-4 py-10 text-white">
      <div className="mx-auto max-w-xl">
        <div className="mb-8 flex items-center gap-4">
          <div className="relative h-16 w-16 overflow-hidden rounded-2xl bg-white">
            <Image src="/adaptive-icon.png" alt="Eduvero" fill className="object-contain" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-400">
              Google Classroom · Secure assessment
            </p>
            <h1 className="mt-1 text-2xl font-bold">Eduvero Student</h1>
          </div>
        </div>

        <section className="glass-card rounded-[2rem] p-8">
          {!attempt && !error && (
            <div role="status">
              <h2 className="text-xl font-bold">Verifying your assignment</h2>
              <p className="mt-2 text-sm text-white/55">
                Confirming your Google identity and Classroom submission…
              </p>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5">
              <h2 className="font-bold">Unable to start assessment</h2>
              <p className="mt-2 text-sm text-red-100/75">{error}</p>
            </div>
          )}

          {attempt && (
            <div className="space-y-6">
              <div>
                <p className="text-sm text-white/50">
                  Verified as <span className="font-semibold text-white">{attempt.identity.email}</span>
                </p>
                <h2 className="mt-5 text-2xl font-bold">{attempt.assessment.title}</h2>
                <p className="mt-1 text-sm text-white/50">
                  {attempt.assessment.questions} questions
                </p>
              </div>

              <div role="status" className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-5">
                <h3 className="font-bold text-amber-100">Student enrollment connection required</h3>
                <p className="mt-2 text-sm leading-relaxed text-amber-50/70">
                  Google has securely verified this Classroom submission. Eduvero must now link the
                  Google student to an enrolled Eduvero student before an attempt can be issued. The
                  assessment remains locked until that server-side mapping is available.
                </p>
              </div>

              <p className="text-xs leading-relaxed text-white/35">
                No access code or student-name selection will be requested. After the enrollment
                mapping is connected, this page will enter fullscreen and open the assessment directly.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default function ClassroomAttemptPage() {
  return (
    <Suspense fallback={null}>
      <AttemptContent />
    </Suspense>
  );
}
