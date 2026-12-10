"use client";

import { useEffect, useState } from "react";
import { getAssessmentByCode } from "@/lib/api";
import type { Assessment } from "@/lib/types";
import { ClassroomStatus } from "@/components/classroom/ClassroomShell";

export function ClassroomAssessmentSummary({
  assessmentCode,
  children,
}: {
  assessmentCode?: string;
  children?: (assessment: Assessment) => React.ReactNode;
}) {
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!assessmentCode) {
      setError("This Classroom attachment is not linked to an Eduvero assessment.");
      return;
    }
    let active = true;
    getAssessmentByCode(assessmentCode)
      .then((value) => active && setAssessment(value))
      .catch(() => active && setError("The linked assessment is unavailable or no longer active."));
    return () => {
      active = false;
    };
  }, [assessmentCode]);

  if (error) return <ClassroomStatus title="Assessment unavailable" message={error} tone="error" />;
  if (!assessment) return <ClassroomStatus title="Loading assessment" message="Retrieving the linked Eduvero activity…" />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-white">{assessment.title}</h2>
        <p className="mt-2 text-sm text-white/55">
          {assessment.questions.length} questions
          {assessment.duration_minutes ? ` · ${assessment.duration_minutes} minutes` : ""}
          {assessment.passage ? " · Includes a passage" : ""}
        </p>
      </div>
      {children?.(assessment)}
    </div>
  );
}
