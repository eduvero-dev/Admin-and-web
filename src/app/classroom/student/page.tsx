"use client";

import { Suspense, useState } from "react";
import { ClassroomLaunchGate } from "@/components/classroom/ClassroomLaunchGate";
import { ClassroomCard, ClassroomShell, ClassroomStatus } from "@/components/classroom/ClassroomShell";
import type {
  ClassroomContextResponse,
  ClassroomLaunchParams,
} from "@/lib/classroom/types";

function StudentLaunchPanel({
  launch,
  classroom,
}: {
  launch: ClassroomLaunchParams;
  classroom: ClassroomContextResponse;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const openAssessment = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/classroom/attempts/launch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(launch),
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok || !body.launchUrl) {
        throw new Error(body.error || "Unable to prepare the secure assessment.");
      }
      window.location.replace(body.launchUrl);
    } catch (launchError) {
      setError(
        launchError instanceof Error
          ? launchError.message
          : "Unable to prepare the secure assessment.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
        <p className="text-sm text-white/55">
          Signed in as <span className="font-semibold text-white">{classroom.identity.email}</span>
        </p>
        <p className="mt-3 text-sm leading-relaxed text-white/55">
          The assessment opens securely in this Classroom view. After submitting, return to the
          assignment and use Classroom&apos;s Turn in action.
        </p>
        <p className="mt-3 text-xs text-white/35">
          Eduvero activity {launch.assessmentCode || "linked from Classroom"}
        </p>
      </div>

      <button
        type="button"
        onClick={openAssessment}
        disabled={loading}
        className="w-full rounded-2xl bg-cyan-500 px-5 py-4 font-bold text-[#021a1d] hover:bg-cyan-400 disabled:opacity-40"
      >
        {loading ? "Preparing assessment…" : "Start assessment"}
      </button>

      {error && (
        <ClassroomStatus title="Unable to start assessment" message={error} tone="error" />
      )}
    </div>
  );
}

function StudentContent() {
  return (
    <ClassroomLaunchGate expectedRole="student">
      {({ launch, classroom }) => (
        <ClassroomShell eyebrow="Google Classroom · Student" title="Eduvero assessment">
          <ClassroomCard>
            <StudentLaunchPanel launch={launch} classroom={classroom} />
          </ClassroomCard>
        </ClassroomShell>
      )}
    </ClassroomLaunchGate>
  );
}

export default function ClassroomStudentPage() {
  return <Suspense fallback={null}><StudentContent /></Suspense>;
}
