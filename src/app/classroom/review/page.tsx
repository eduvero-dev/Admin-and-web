"use client";

import { Suspense, useEffect, useState } from "react";
import { ClassroomLaunchGate } from "@/components/classroom/ClassroomLaunchGate";
import { ClassroomCard, ClassroomShell, ClassroomStatus } from "@/components/classroom/ClassroomShell";
import type { ClassroomLaunchParams } from "@/lib/classroom/types";

interface ReviewResponse {
  status: "NOT_STARTED" | "STARTED" | "SUBMITTED";
  message?: string;
  studentEmail?: string;
  assessment?: {
    title: string;
    code: string;
    questions: Array<{
      id: string;
      number: number;
      text: string;
      answer: string | null;
      answerText: string | null;
    }>;
  };
  score?: number;
  submittedAt?: string;
  gradeSync?: { status: "not-ready" | "synced" | "error"; message?: string };
}

function ReviewPanel({ launch }: { launch: ClassroomLaunchParams }) {
  const [review, setReview] = useState<ReviewResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/classroom/submissions/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(launch),
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Unable to load this submission.");
        return body as ReviewResponse;
      })
      .then(setReview)
      .catch((requestError) => {
        if (requestError instanceof DOMException && requestError.name === "AbortError") return;
        setError(requestError instanceof Error ? requestError.message : "Unable to load this submission.");
      });
    return () => controller.abort();
  }, [launch]);

  if (error) return <ClassroomStatus title="Unable to load student work" message={error} tone="error" />;
  if (!review) return <ClassroomStatus title="Loading student work" message="Retrieving the verified Eduvero submission…" />;
  if (review.status === "NOT_STARTED") {
    return <ClassroomStatus title="Not started" message={review.message || "This student has not opened the assessment."} />;
  }
  if (!review.assessment) {
    return <ClassroomStatus title="Submission unavailable" message="Eduvero could not load this student’s assessment record." tone="error" />;
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
        <p className="text-sm text-white/50">{review.studentEmail}</p>
        <div className="mt-3 flex items-end justify-between gap-4">
          <div><h2 className="text-xl font-bold">{review.assessment.title}</h2><p className="mt-1 text-xs text-white/35">{review.assessment.code}</p></div>
          {typeof review.score === "number" && <p className="text-4xl font-black text-cyan-400">{review.score}%</p>}
        </div>
      </div>

      {review.status === "STARTED" ? (
        <ClassroomStatus title="In progress" message="The student has started this assessment but has not submitted it yet." />
      ) : (
        <>
          {review.gradeSync?.status === "synced" && <ClassroomStatus title="Grade synced" message="The Eduvero score has been written to this Classroom attachment." tone="success" />}
          {review.gradeSync?.status === "error" && <ClassroomStatus title="Grade sync needs attention" message={review.gradeSync.message || "Unable to sync the grade to Classroom."} tone="error" />}
          <div className="space-y-3">
            {review.assessment.questions.map((question) => (
              <div key={question.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <p className="font-semibold">{question.number}. {question.text}</p>
                <p className="mt-3 text-sm text-white/55">
                  {question.answer ? <><span className="font-bold text-cyan-300">{question.answer}</span>{question.answerText ? ` · ${question.answerText}` : ""}</> : "No answer submitted"}
                </p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ReviewContent() {
  return (
    <ClassroomLaunchGate expectedRole="teacher" requireSubmission>
      {({ launch }) => (
        <ClassroomShell eyebrow="Google Classroom · Teacher" title="Student work review">
          <ClassroomCard><ReviewPanel launch={launch} /></ClassroomCard>
        </ClassroomShell>
      )}
    </ClassroomLaunchGate>
  );
}

export default function ClassroomReviewPage() {
  return <Suspense fallback={null}><ReviewContent /></Suspense>;
}
