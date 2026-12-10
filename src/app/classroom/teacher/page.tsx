"use client";

import { Suspense } from "react";
import { ClassroomAssessmentSummary } from "@/components/classroom/ClassroomAssessmentSummary";
import { ClassroomLaunchGate } from "@/components/classroom/ClassroomLaunchGate";
import { ClassroomCard, ClassroomShell } from "@/components/classroom/ClassroomShell";

function TeacherContent() {
  return (
    <ClassroomLaunchGate expectedRole="teacher">
      {({ launch, classroom }) => (
        <ClassroomShell eyebrow="Google Classroom · Teacher" title="Assessment preview">
          <ClassroomCard>
            <ClassroomAssessmentSummary assessmentCode={launch.assessmentCode}>
              {(assessment) => (
                <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-white/55">
                  This assessment is attached to the current Classroom item. Student attempts will be available here after the Eduvero backend maps Google submission IDs to assessment attempts.
                  <span className="mt-3 block text-xs text-white/35">Viewing as {classroom.identity.email} · {assessment.assessment_id}</span>
                </div>
              )}
            </ClassroomAssessmentSummary>
          </ClassroomCard>
        </ClassroomShell>
      )}
    </ClassroomLaunchGate>
  );
}

export default function ClassroomTeacherPage() {
  return <Suspense fallback={null}><TeacherContent /></Suspense>;
}
