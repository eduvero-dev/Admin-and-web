"use client";

import { Suspense } from "react";
import { ClassroomAssessmentSummary } from "@/components/classroom/ClassroomAssessmentSummary";
import { ClassroomLaunchGate } from "@/components/classroom/ClassroomLaunchGate";
import { ClassroomCard, ClassroomShell, ClassroomStatus } from "@/components/classroom/ClassroomShell";

function ReviewContent() {
  return (
    <ClassroomLaunchGate expectedRole="teacher" requireSubmission>
      {({ launch }) => (
        <ClassroomShell eyebrow="Google Classroom · Teacher" title="Student work review">
          <ClassroomCard>
            <ClassroomAssessmentSummary assessmentCode={launch.assessmentCode}>
              {() => (
                <ClassroomStatus
                  title="Submission mapping pending"
                  message={`The review view is correctly scoped to Classroom submission ${launch.submissionId}. Eduvero result retrieval and grade passback require the backend mapping service.`}
                />
              )}
            </ClassroomAssessmentSummary>
          </ClassroomCard>
        </ClassroomShell>
      )}
    </ClassroomLaunchGate>
  );
}

export default function ClassroomReviewPage() {
  return <Suspense fallback={null}><ReviewContent /></Suspense>;
}
