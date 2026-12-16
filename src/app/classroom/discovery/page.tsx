"use client";

import { Suspense, useEffect, useState } from "react";
import { ClassroomLaunchGate } from "@/components/classroom/ClassroomLaunchGate";
import {
  ClassroomCard,
  ClassroomShell,
  ClassroomStatus,
} from "@/components/classroom/ClassroomShell";

interface ClassroomAssessmentLookup {
  code: string;
  title: string;
  status: string;
  opensAt: string | null;
  expiresAt: string;
  durationMinutes: number | null;
}

function DiscoveryContent() {
  const [code, setCode] = useState("");
  const [assessment, setAssessment] = useState<ClassroomAssessmentLookup | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState("");

  useEffect(() => {
    if (!created) return;
    const timer = window.setTimeout(() => {
      window.parent.postMessage({ type: "Classroom", action: "closeIframe" }, "*");
    }, 750);
    return () => window.clearTimeout(timer);
  }, [created]);

  return (
    <ClassroomLaunchGate expectedRole="teacher" requireAttachment={false}>
      {({ launch, classroom }) => {
        const findAssessment = async () => {
          setLoading(true);
          setError("");
          setCreated("");
          try {
            const response = await fetch("/api/classroom/assessments/lookup", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...launch,
                assessmentCode: code.trim().toUpperCase(),
              }),
            });
            const body = await response.json();
            if (!response.ok) throw new Error(body.error || "Assessment unavailable.");
            setAssessment(body as ClassroomAssessmentLookup);
          } catch (lookupError) {
            setAssessment(null);
            setError(
              lookupError instanceof Error
                ? lookupError.message
                : "No active Eduvero assessment was found for that access code.",
            );
          } finally {
            setLoading(false);
          }
        };

        const createAttachment = async () => {
          if (!assessment || !launch.addOnToken) return;
          setLoading(true);
          setError("");
          try {
            const response = await fetch("/api/classroom/attachments", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...launch,
                assessmentCode: code.trim().toUpperCase(),
              }),
            });
            const body = await response.json();
            if (!response.ok) throw new Error(body.error || "Unable to attach the assessment.");
            setCreated(body.id || "created");
          } catch (createError) {
            setError(createError instanceof Error ? createError.message : "Unable to attach the assessment.");
          } finally {
            setLoading(false);
          }
        };

        return (
          <ClassroomShell eyebrow="Google Classroom · Teacher" title="Attach an Eduvero assessment">
            <ClassroomCard>
              <p className="mb-6 text-sm text-white/55">
                Signed in as <span className="font-semibold text-white">{classroom.identity.email}</span>
              </p>
              {created ? (
                <ClassroomStatus
                  title="Assessment attached"
                  message="The Eduvero activity has been added. You can return to the Classroom assignment."
                  tone="success"
                />
              ) : (
                <div className="space-y-5">
                  <div>
                    <label htmlFor="assessment-code" className="mb-2 block text-xs font-bold uppercase tracking-widest text-white/50">
                      Assessment access code
                    </label>
                    <div className="flex gap-3">
                      <input
                        id="assessment-code"
                        value={code}
                        onChange={(event) => setCode(event.target.value.toUpperCase())}
                        maxLength={24}
                        className="glass-input min-w-0 flex-1 rounded-2xl px-4 py-3 font-bold uppercase"
                        placeholder="Enter code"
                      />
                      <button
                        type="button"
                        onClick={findAssessment}
                        disabled={!code.trim() || loading}
                        className="rounded-2xl border border-white/10 bg-white/10 px-5 py-3 font-bold hover:bg-white/15 disabled:opacity-40"
                      >
                        Find
                      </button>
                    </div>
                  </div>
                  {assessment && (
                    <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-5">
                      <h2 className="font-bold">{assessment.title}</h2>
                      <p className="mt-1 text-sm text-white/50">
                        {assessment.status === "scheduled" ? "Scheduled" : "Open"}
                        {assessment.durationMinutes ? ` · ${assessment.durationMinutes} minutes` : ""}
                      </p>
                      <button
                        type="button"
                        onClick={createAttachment}
                        disabled={loading || !launch.addOnToken}
                        className="mt-5 w-full rounded-2xl bg-cyan-500 px-5 py-4 font-bold text-[#021a1d] hover:bg-cyan-400 disabled:opacity-40"
                      >
                        {loading ? "Attaching…" : "Attach assessment"}
                      </button>
                    </div>
                  )}
                  {error && <ClassroomStatus title="Unable to continue" message={error} tone="error" />}
                </div>
              )}
            </ClassroomCard>
          </ClassroomShell>
        );
      }}
    </ClassroomLaunchGate>
  );
}

export default function ClassroomDiscoveryPage() {
  return (
    <Suspense fallback={null}>
      <DiscoveryContent />
    </Suspense>
  );
}
