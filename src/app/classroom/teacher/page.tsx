"use client";

import { Suspense, useEffect, useState } from "react";
import { ClassroomLaunchGate } from "@/components/classroom/ClassroomLaunchGate";
import { ClassroomCard, ClassroomShell, ClassroomStatus } from "@/components/classroom/ClassroomShell";
import type { ClassroomContextResponse, ClassroomLaunchParams } from "@/lib/classroom/types";

interface TeacherSummary {
  title: string;
  assessmentCode?: string;
  started: number;
  submitted: number;
  averageScore: number | null;
}

function TeacherPanel({ launch, classroom }: { launch: ClassroomLaunchParams; classroom: ClassroomContextResponse }) {
  const [summary, setSummary] = useState<TeacherSummary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/classroom/submissions/summary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(launch),
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Unable to load the assessment summary.");
        return body as TeacherSummary;
      })
      .then(setSummary)
      .catch((requestError) => {
        if (requestError instanceof DOMException && requestError.name === "AbortError") return;
        setError(requestError instanceof Error ? requestError.message : "Unable to load the assessment summary.");
      });
    return () => controller.abort();
  }, [launch]);

  if (error) return <ClassroomStatus title="Unable to load assessment" message={error} tone="error" />;
  if (!summary) return <ClassroomStatus title="Loading assessment" message="Retrieving Classroom submission activity…" />;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
        <h2 className="text-xl font-bold">{summary.title}</h2>
        <p className="mt-1 text-xs text-white/35">{summary.assessmentCode || launch.assessmentCode} · Viewing as {classroom.identity.email}</p>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center"><p className="text-2xl font-black">{summary.started}</p><p className="mt-1 text-xs text-white/40">Started</p></div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center"><p className="text-2xl font-black">{summary.submitted}</p><p className="mt-1 text-xs text-white/40">Submitted</p></div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center"><p className="text-2xl font-black">{summary.averageScore === null ? "—" : `${summary.averageScore}%`}</p><p className="mt-1 text-xs text-white/40">Average</p></div>
      </div>
      <p className="text-sm leading-6 text-white/50">Open a student’s attachment from Classroom’s Student Work view to inspect answers and sync that student’s score.</p>
    </div>
  );
}

function TeacherContent() {
  return (
    <ClassroomLaunchGate expectedRole="teacher">
      {({ launch, classroom }) => (
        <ClassroomShell eyebrow="Google Classroom · Teacher" title="Assessment overview">
          <ClassroomCard><TeacherPanel launch={launch} classroom={classroom} /></ClassroomCard>
        </ClassroomShell>
      )}
    </ClassroomLaunchGate>
  );
}

export default function ClassroomTeacherPage() {
  return <Suspense fallback={null}><TeacherContent /></Suspense>;
}
